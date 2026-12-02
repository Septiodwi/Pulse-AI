<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DashboardIcon from '../components/DashboardIcon.vue'
import { api } from '../lib/api'
import { auth } from '../lib/auth'

const labels = { PREVIEW: 'Pratinjau', DRAFT: 'Draft', REVIEW: 'Menunggu Review', APPROVED: 'Disetujui', REJECTED: 'Ditolak' }
type Status = keyof typeof labels
interface Content {
  id: string
  status: Status
  source: 'MANUAL' | 'SIGNAL'
  title: string
  productName: string
  executionId?: string
  publication?: { postId?: string; scheduledAt: string | null; status?: string }
  productId: string
  caption: string
  image: string
  additionalImages?: string[]
  carousel?: { topic: string; takeaway: string; slides: { message: string }[] }
  imageReason: string
  captionReason: string
  createdAt: string
  history: { status: Status; at: string }[]
}
const route = useRoute()
const router = useRouter()
const manual = computed(() => route.path.endsWith('/new'))
const products = ref<{ id: string; name: string }[]>([])
const items = ref<Content[]>([])
const result = ref<Content>()
const detail = ref<Content>()
const dialog = ref<HTMLDialogElement>()
const form = ref({ productId: '', brief: '', goal: '', kind: 'Post Media Sosial', ratio: '1:1', style: 'Ceria & Edukatif' })
const imageMode = ref('single')
const imageCount = ref(2)
const slide = ref(0)
const detailSlide = ref(0)
const imagesOf = (item: Content) => [item.image, ...(item.additionalImages ?? [])]
const formBody = computed(() => JSON.stringify({ ...form.value, goal: form.value.goal || undefined, imageCount: imageMode.value === 'carousel' ? imageCount.value : 1 }))
const busy = ref(false)
const generating = ref(false)
const step = ref(1)
const refineBrief = ref('')
const appliedBrief = ref('')
const hasUnappliedBrief = computed(() => (refineBrief.value.trim() || form.value.brief.trim()) !== appliedBrief.value)
const error = ref('')
const source = ref('')
const status = ref('')
const product = ref('')
const search = ref('')
const page = ref(1)
const pageSize = ref(5)
const tabs = [{ id: '', name: 'Semua Konten' }, { id: 'SIGNAL', name: 'Dibuat oleh Agent' }, { id: 'MANUAL', name: 'Dibuat Manual' }]
interface Comment { id: string; text: string | null; author_username: string | null; commented_at: string; account: { platform: string } }
interface CommentPage { status: string; count: number | null; comments: Comment[]; nextCursor: string | null }
const counts = ref<Record<string, number | null>>({})
const publicationStates = ref<Record<string, string>>({})
const publicationLabels: Record<string, string> = {
  scheduled: 'Dijadwalkan', publishing: 'Sedang diposting', published: 'Diposting',
  partial: 'Terbit sebagian', failed: 'Gagal diposting', draft: 'Draft di Tebar', canceled: 'Dibatalkan',
}
const scheduledAt = ref('')
const commentDialog = ref<HTMLDialogElement>()
const commentItem = ref<Content>()
const comments = ref<Comment[]>([])
const nextCursor = ref<string | null>(null)
const commentsBusy = ref(false)
const commentsError = ref('')
let commentRequest: AbortController | undefined
const statuses = ['DRAFT', 'REVIEW', 'APPROVED', 'REJECTED'] as const
const filtered = computed(() => items.value.filter((item) =>
  (!route.query.executionId || item.executionId === route.query.executionId) &&
  (!source.value || item.source === source.value) && (!status.value || item.status === status.value) &&
  (!product.value || item.productId === product.value) &&
  `${item.title} ${item.productName} ${item.caption}`.toLowerCase().includes(search.value.trim().toLowerCase()),
))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const date = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value))

watch([source, status, product, search, pageSize, () => route.query.executionId], () => { page.value = 1 })
watch(totalPages, (pages) => { page.value = Math.min(page.value, pages) })

watch(rows, (visible) => {
  for (const item of visible) {
    if (!item.publication?.postId) continue
    void api<CommentPage>(`/content/${item.id}/comments?count=1`).then((data) => {
      counts.value[item.id] = data.count
      publicationStates.value[item.id] = data.status
    }).catch(() => { counts.value[item.id] = null })
  }
})

async function readComments(item: Content, cursor?: string) {
  if (cursor && commentsBusy.value) return
  if (!cursor) {
    commentItem.value = item
    comments.value = []
    nextCursor.value = null
    commentDialog.value?.showModal()
  }
  commentRequest?.abort()
  const request = new AbortController()
  commentRequest = request
  commentsError.value = ''
  commentsBusy.value = true
  try {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
    const data = await api<CommentPage>(`/content/${item.id}/comments${query}`, { cache: 'no-store', signal: request.signal })
    if (request.signal.aborted) return
    comments.value = [...comments.value, ...data.comments]
    nextCursor.value = data.nextCursor
    publicationStates.value[item.id] = data.status
    if (data.count !== null) counts.value[item.id] = data.count
  } catch (cause) {
    if (!request.signal.aborted) commentsError.value = (cause as Error).message
  } finally {
    if (commentRequest === request) commentsBusy.value = false
  }
}

async function load() {
  const { items: list } = await api<{ items: Content[] }>('/content')
  items.value = list
}

watch(manual, async (newContent) => {
  error.value = ''
  try {
    if (newContent) {
      step.value = 1
      refineBrief.value = ''
      result.value = undefined
      products.value = (await api<{ products: typeof products.value }>('/products')).products
      if (!products.value.some((item) => item.id === form.value.productId)) form.value.productId = products.value[0]?.id ?? ''
    } else {
      await load()
      const selected = items.value.find((item) => item.id === route.query.detail && (!route.query.executionId || item.executionId === route.query.executionId))
      if (selected) open(selected)
    }
  } catch (cause) { error.value = (cause as Error).message }
}, { immediate: true })

async function generate() {
  busy.value = true
  generating.value = true
  error.value = ''
  const body = formBody.value
  const brief = step.value === 2 ? refineBrief.value.trim() || form.value.brief.trim() : form.value.brief.trim()
  try {
    const previous = step.value === 2 && result.value?.productId === form.value.productId ? result.value : undefined
    const payload = previous
      ? JSON.stringify({ ...JSON.parse(body), brief, previous: { title: previous.title, caption: previous.caption } })
      : body
    const { content } = await api<{ content: Content }>('/content/generate', { method: 'POST', body: payload })
    if (previous && (JSON.stringify(imagesOf(content)) === JSON.stringify(imagesOf(previous)) && content.caption === previous.caption)) {
      error.value = 'Provider mengembalikan gambar dan caption yang sama. Coba Generate Ulang.'
      return
    }
    slide.value = 0
    result.value = content
    refineBrief.value = brief
    appliedBrief.value = brief
    step.value = 2
  } catch (cause) { error.value = (cause as Error).message }
  finally { generating.value = false; busy.value = false }
}

async function regenerateSlide(item: Content, index: number) {
  busy.value = true
  generating.value = true
  error.value = ''
  try {
    const { content } = await api<{ content: Content }>(`/content/${item.id}/slides/${index}/regenerate`, { method: 'POST' })
    result.value = content
  } catch (cause) { error.value = (cause as Error).message }
  finally { generating.value = false; busy.value = false }
}

async function transition(item: Content, next: Status) {
  busy.value = true
  error.value = ''
  try {
    const schedule = item.publication ? item.publication.scheduledAt
      : scheduledAt.value ? new Date(`${scheduledAt.value}+07:00`).toISOString() : undefined
    await api(`/content/${item.id}/status`, {
      method: 'PATCH', body: JSON.stringify({ status: next, ...(next === 'APPROVED' && schedule ? { scheduledAt: schedule } : {}) }),
    })
    if (manual.value) await router.push('/content')
    else {
      await load()
      if (detail.value?.id === item.id) detail.value = items.value.find((row) => row.id === item.id)
    }
  } catch (cause) { error.value = (cause as Error).message }
  finally { busy.value = false }
}

function open(item: Content) {
  scheduledAt.value = ''
  detailSlide.value = 0
  detail.value = item
  dialog.value?.showModal()
}

async function copyCaption(caption: string) {
  try { await navigator.clipboard.writeText(caption) }
  catch { error.value = 'Caption gagal disalin.' }
}
</script>

<template>
  <section class="generator">
    <header class="page-heading">
      <nav v-if="manual" class="breadcrumb" aria-label="Breadcrumb">
        <RouterLink to="/content">Content Idea Generator</RouterLink><span aria-hidden="true">›</span><strong>Buat Konten Baru</strong>
      </nav>
      <div class="heading-row">
        <div>
          <h1>{{ manual ? 'Buat Konten Baru' : 'Content Idea Generator' }}</h1>
          <p>{{ manual ? 'Buat gambar dan caption promosi berdasarkan Profil Produk' : 'Kelola konten promosi dari generator manual dan Signal Agent' }}</p>
        </div>
        <RouterLink v-if="!manual && auth.isAdmin.value" class="primary create" to="/content/new"><DashboardIcon name="add" /> Buat Konten Baru</RouterLink>
      </div>
    </header>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <template v-if="manual">
      <ol class="steps" aria-label="Tahapan pembuatan konten">
        <li v-for="(label, index) in ['Atur Konten', 'Tentukan Hasil', 'Selesai']" :key="label"
            :class="{ current: step === index + 1, complete: step > index + 1 }"
            :aria-current="step === index + 1 ? 'step' : undefined">
          <span>{{ step > index + 1 ? '✓' : String(index + 1).padStart(2, '0') }}</span>{{ label }}
        </li>
      </ol>
      <form v-if="step === 1" class="panel setup" @submit.prevent="generate">
        <h2><span class="section-icon" aria-hidden="true"><b>i</b></span>Informasi Konten</h2>
        <fieldset :disabled="busy">
          <div class="setup-fields">
            <label><span>Pilih Produk <em>*</em></span>
              <select v-model="form.productId" required><option value="" disabled>Pilih produk</option><option v-for="item in products" :key="item.id" :value="item.id">{{ item.name }}</option></select>
            </label>
            <label><span>Tujuan Konten <small>(opsional)</small></span>
              <select v-model="form.goal">
                <option value="">Pilih tujuan</option>
                <optgroup label="TOFU — Awareness">
                  <option value="TOFU_EDUCATION">Edukasi</option>
                  <option value="TOFU_ENTERTAINMENT">Hiburan</option>
                  <option value="TOFU_INSPIRATION">Inspirasi</option>
                </optgroup>
                <optgroup label="MOFU — Consideration">
                  <option value="MOFU_CASE_STUDY">Studi Kasus</option>
                  <option value="MOFU_COMPARISON">Perbandingan</option>
                  <option value="MOFU_LEAD_MAGNET">Webinar atau E-book</option>
                  <option value="MOFU_FAQ">FAQ dan Mitos vs Fakta</option>
                </optgroup>
                <optgroup label="BOFU — Conversion">
                  <option value="BOFU_SOCIAL_PROOF">Testimoni dan Ulasan</option>
                  <option value="BOFU_DEMO">Demo Produk atau Tutorial</option>
                  <option value="BOFU_OFFER">Promo dan Penawaran Terbatas</option>
                </optgroup>
              </select>
            </label>
          </div>
          <label><span class="field-heading"><span>Brief Konten <em>*</em></span><small>{{ form.brief.length }}/2.000</small></span>
            <textarea v-model="form.brief" required maxlength="2000" placeholder="Tema, pesan utama, dan target audiens" />
          </label>
            <div class="preferences">
              <label>Format Post<select v-model="imageMode"><option value="single">Single Post</option><option value="carousel">Carousel</option></select></label>
              <label v-if="imageMode === 'carousel'">Jumlah gambar<select v-model.number="imageCount"><option v-for="count in [2, 3, 4, 5]" :key="count" :value="count">{{ count }}</option></select></label>
              <label>Jenis Konten<select v-model="form.kind"><option>Post Media Sosial</option><option>Story</option><option>Banner</option></select></label>
              <label>Rasio Gambar<select v-model="form.ratio"><option>1:1</option><option>4:5</option><option>9:16</option><option>16:9</option></select></label>
              <label>Gaya Visual<select v-model="form.style"><option>Ceria &amp; Edukatif</option><option>Minimalis</option><option>Premium</option><option>Natural</option></select></label>
            </div>
        </fieldset>
        <footer class="actions form-actions">
          <RouterLink to="/content">Batal</RouterLink>
          <button class="primary" type="submit" :disabled="busy || !form.productId || !form.brief.trim()">{{ busy ? 'Memproses…' : 'Generate' }}</button>
        </footer>
        <div v-if="generating" class="pulse-loading" role="status">
          <div class="loading-brand"><img src="/pulse-wordmark.png" alt="" /></div>
          <p>Membuat gambar dan caption…</p>
        </div>
      </form>
      <div v-else-if="result" class="columns review-columns">
        <form v-if="step === 2" class="panel tweak" @submit.prevent="generate">
          <h2><span class="section-icon" aria-hidden="true"><b>i</b></span>Tweak Konten <span class="badge ai-badge">AI Generated</span></h2>
          <p>Ubah prompt atau brief jika hasil di sebelah kanan belum sesuai, lalu klik Regenerate</p>
          <label><span class="field-heading"><span>Refine Brief <small>(opsional)</small></span><small>{{ refineBrief.length }}/2.000</small></span>
            <textarea v-model="refineBrief" maxlength="2000" :disabled="busy" />
          </label>
          <button class="regenerate" type="submit" :disabled="busy"><DashboardIcon name="refresh" /> {{ generating ? 'Memproses…' : 'Regenerate AI' }}</button>
          <p v-if="hasUnappliedBrief">Klik Regenerate AI untuk menerapkan perubahan brief.</p>
          <footer class="actions form-actions">
            <button type="button" :disabled="busy" @click="step = 1">Kembali</button>
            <button type="button" class="primary" :disabled="busy || hasUnappliedBrief" @click="step = 3">Lanjut ke Simpan</button>
          </footer>
        </form>
        <section v-else class="panel">
          <h2><span class="section-icon" aria-hidden="true">✓</span>Simpan Konten</h2>
          <p>{{ result.title }}</p>
          <footer class="actions form-actions">
            <button type="button" :disabled="busy" @click="step = 2">Kembali</button>
            <button type="button" class="primary" :disabled="busy" @click="transition(result, 'DRAFT')">Simpan Konten</button>
          </footer>
        </section>
        <section class="panel preview">
          <h2><span class="section-icon"><DashboardIcon name="eye" /></span>Preview Konten</h2>
            <div class="result">
              <div>
                <div class="preview-image">
                  <img :src="imagesOf(result)[slide]" :alt="`${result.title}, gambar ${slide + 1}`" :aria-busy="generating" />
                  <div v-if="generating" class="preview-loading" role="status">
                    <div class="loading-brand"><img src="/pulse-wordmark.png" alt="" /></div>
                    <span>Regenerate gambar…</span>
                  </div>
                </div>
                <nav v-if="imagesOf(result).length > 1" class="slide-picker result-slides" aria-label="Pilih gambar hasil">
                  <button v-for="(image, index) in imagesOf(result)" :key="index" type="button"
                          :aria-pressed="slide === index" :disabled="generating" @click="slide = index">
                    <img :src="image" alt="" /><span>Slide {{ index + 1 }}</span>
                  </button>
                </nav>
                <div v-if="result.carousel" class="inset">
                  <strong>{{ result.carousel.topic }}</strong>
                  <p>{{ result.carousel.slides[slide]?.message }}</p>
                  <button type="button" :disabled="busy" @click="regenerateSlide(result, slide)">Generate Ulang Slide {{ slide + 1 }}</button>
                </div>
              </div>
              <section class="preview-caption"><h3>Caption <button type="button" @click="copyCaption(result.caption)">Salin</button></h3><p class="caption">{{ result.caption }}</p></section>
            </div>
        </section>
      </div>
    </template>
    <template v-else>
      <div class="metrics">
        <div><span>Total Konten</span><strong>{{ items.length }} konten</strong></div>
        <div v-for="state in statuses" :key="state" :data-status="state"><span>{{ labels[state] }}</span><strong>{{ items.filter((item) => item.status === state).length }} konten</strong></div>
      </div>
      <section class="panel list-panel">
        <p v-if="route.query.executionId">Hasil dari riwayat pengambilan terpilih · <RouterLink to="/content">Lihat semua konten</RouterLink></p>
        <label class="search-box">
          <span aria-hidden="true"></span>
          <input v-model="search" type="search" aria-label="Cari konten" placeholder="Cari judul, produk, atau caption ..." />
        </label>
        <div class="toolbar list-toolbar">
          <div class="tabs" aria-label="Sumber konten"><button v-for="tab in tabs" :key="tab.id" :aria-pressed="source === tab.id" :class="{ primary: source === tab.id }" @click="source = tab.id">{{ tab.name }}</button></div>
          <div class="filters">
        <select v-model="product" aria-label="Filter produk"><option value="">Semua Produk</option><option v-for="item in new Map(items.map((row) => [row.productId, row.productName]))" :key="item[0]" :value="item[0]">{{ item[1] }}</option></select>
        <select v-model="status" aria-label="Filter status"><option value="">Semua Status</option><option v-for="state in statuses" :key="state" :value="state">{{ labels[state] }}</option></select>
          </div>
        </div>
      <div class="table-wrap" tabindex="0" role="region" aria-label="Tabel konten">
        <table>
          <colgroup><col class="thumbnail-col" /><col class="title-col" /><col class="product-col" /><col class="source-col" /><col class="status-col" /><col class="extra-col" span="3" /></colgroup>
          <thead><tr><th>Thumbnail</th><th>Judul Konten</th><th>Produk</th><th>Sumber</th><th>Status</th><th>Tanggal Dibuat</th><th>Komentar</th><th>Aksi</th></tr></thead>
          <tbody>
            <tr v-for="item in rows" :key="item.id">
              <td><div class="thumb-card"><img class="thumb" :src="item.image" alt="" loading="lazy" /><span>{{ item.additionalImages?.length ? 'Carousel' : 'Single Post' }}<small>{{ imagesOf(item).length }} gambar</small></span></div></td>
              <td><button class="title-button" @click="open(item)">{{ item.title }}</button><small class="excerpt">{{ item.caption }}</small></td>
              <td>{{ item.productName }}</td><td>{{ item.source === 'SIGNAL' ? 'Signal Agent' : 'Manual' }}</td>
              <td><span class="badge" :data-status="publicationStates[item.id] ?? item.publication?.status ?? item.status">{{ publicationLabels[publicationStates[item.id] ?? item.publication?.status ?? ''] ?? labels[item.status] }}</span></td><td>{{ date(item.createdAt) }}</td>
              <td><button v-if="item.publication?.postId" :aria-label="`Lihat komentar ${item.title}`" @click="readComments(item)">{{ counts[item.id] ?? '—' }}</button><span v-else>—</span></td>
              <td><button @click="open(item)">Detail</button></td>
            </tr>
            <tr v-if="!rows.length"><td colspan="8" class="empty">Belum ada konten yang cocok.</td></tr>
          </tbody>
        </table>
      </div>
      <footer class="pagination">
        <div><label>Menampilkan: <select v-model.number="pageSize"><option v-for="size in [5, 10, 20]" :key="size" :value="size">{{ size }}</option></select></label><span>dari {{ filtered.length }} data</span></div>
        <div><button :disabled="page === 1" @click="page--"><span aria-hidden="true">‹</span> Sebelumnya</button><button :disabled="page === totalPages" @click="page++">Berikutnya <span aria-hidden="true">›</span></button></div>
      </footer>
      </section>
      <dialog ref="dialog" class="detail-dialog" aria-labelledby="detail-title" @close="detail = undefined">
        <div v-if="detail">
          <header class="detail-top">
            <span class="detail-icon" aria-hidden="true">✧</span><h2 id="detail-title">Detail Konten</h2>
            <span class="badge" :data-status="detail.status">{{ publicationLabels[publicationStates[detail.id] ?? detail.publication?.status ?? ''] ?? labels[detail.status] }}</span>
            <button class="detail-close" aria-label="Tutup detail" @click="dialog?.close()">×</button>
          </header>
          <div class="columns detail-content">
            <figure class="detail-preview">
              <img :src="imagesOf(detail)[detailSlide]" :alt="`${detail.title}, gambar ${detailSlide + 1}`" />
              <nav v-if="imagesOf(detail).length > 1" class="slide-picker" aria-label="Pilih gambar konten">
                <button v-for="(_, index) in imagesOf(detail)" :key="index" type="button" :aria-pressed="detailSlide === index" @click="detailSlide = index">{{ index + 1 }}</button>
              </nav>
              <figcaption v-if="detail.carousel">{{ detail.carousel.slides[detailSlide]?.message }}</figcaption>
              <figcaption><a :href="imagesOf(detail)[detailSlide]" :download="`konten-${detailSlide + 1}`">↓ Unduh gambar</a></figcaption>
            </figure>
            <div class="detail-info">
              <h3 class="detail-name">{{ detail.title }}</h3>
              <dl class="detail-meta">
                <div><dt>Produk</dt><dd>{{ detail.productName }}</dd></div>
                <div><dt>Sumber</dt><dd>{{ detail.source === 'SIGNAL' ? 'AI Content Intelligence' : 'Manual' }}</dd></div>
                <div><dt>Dibuat</dt><dd>{{ date(detail.createdAt) }} WIB</dd></div>
              </dl>
              <section v-if="detail.publication?.postId" class="inset">
                <h3>Publikasi Tebar</h3>
                <p>{{ publicationLabels[publicationStates[detail.id] ?? detail.publication.status ?? ''] }}</p>
                <code>{{ detail.publication.postId }}</code>
                <p v-if="detail.publication.scheduledAt">{{ date(detail.publication.scheduledAt) }} WIB</p>
              </section>
              <section class="inset"><h3>Caption <button @click="copyCaption(detail.caption)">Salin</button></h3><p class="caption">{{ detail.caption }}</p></section>
              <section class="inset"><h3>Penjelasan Hasil AI</h3><dl><dt>Gambar</dt><dd>{{ detail.imageReason }}</dd><dt>Caption</dt><dd>{{ detail.captionReason }}</dd></dl></section>
              <section class="inset"><h3>Riwayat Status</h3><ol class="history"><li v-for="entry in detail.history" :key="entry.status">{{ labels[entry.status] }} <small>{{ date(entry.at) }}</small></li></ol></section>
              <p v-if="error" role="alert" class="error">{{ error }}</p>
              <div v-if="auth.isAdmin.value" class="actions">
                <button v-if="detail.status === 'DRAFT'" class="primary" :disabled="busy" @click="transition(detail, 'REVIEW')">Ajukan Review</button>
                <template v-if="['REVIEW', 'APPROVED'].includes(detail.status) && !detail.publication?.postId">
                  <label v-if="!detail.publication">Jadwal publikasi (WIB)
                    <input v-model="scheduledAt" type="datetime-local" :disabled="busy" />
                    <small>Kosongkan untuk memposting sekarang.</small>
                  </label>
                  <button v-if="detail.status === 'REVIEW' && !detail.publication" :disabled="busy" @click="transition(detail, 'REJECTED')">Tolak</button>
                  <button class="primary" :disabled="busy" @click="transition(detail, 'APPROVED')">{{ busy ? 'Mengirim ke Tebar…' : detail.publication ? 'Ulangi Pengiriman' : scheduledAt ? 'Setujui & Jadwalkan' : 'Setujui & Posting Sekarang' }}</button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </dialog>
      <dialog ref="commentDialog" class="comment-dialog" aria-labelledby="comment-title" @close="commentRequest?.abort()">
        <div class="toolbar"><h2 id="comment-title">Komentar</h2><button @click="commentDialog?.close()">Tutup</button></div>
        <p v-if="commentItem">{{ commentItem.title }}</p>
        <article v-for="comment in comments" :key="comment.id" class="inset">
          <strong>{{ comment.author_username || 'Pengguna' }}</strong>
          <small> · {{ comment.account.platform }} · {{ date(comment.commented_at) }}</small>
          <p class="caption">{{ comment.text }}</p>
        </article>
        <p v-if="commentsBusy" role="status">Memuat komentar…</p>
        <p v-else-if="commentsError" role="alert">{{ commentsError }}</p>
        <p v-else-if="!comments.length">{{ commentItem && ['published', 'partial'].includes(publicationStates[commentItem.id] ?? '') ? 'Belum ada komentar tersinkron.' : 'Komentar tersedia setelah konten terbit.' }}</p>
        <button v-if="commentItem && nextCursor" :disabled="commentsBusy" @click="readComments(commentItem, nextCursor)">Muat komentar berikutnya</button>
      </dialog>
    </template>
  </section>
</template>

<style scoped>
.generator {
  --line: #d0ebee;
  --muted: #52647a;
  --subtle: #71849a;
  --cyan: #08adb9;
  --accent: linear-gradient(105deg, #61cbd0, #19a9bb);
  --panel: #fff;
  --gap: clamp(14px, 1.4vw, 20px);
  --control: 44px;
  color: #172334;
  font-size: clamp(14px, 1vw, 16px);
}
.generator .page-heading h1 { font-size: clamp(1.5rem, 1.25rem + .5vw, 1.875rem); line-height: 1.15; letter-spacing: -.025em; margin: 0 0 5px; }
.page-heading p, .tweak > p { margin: 0; color: var(--muted); font-size: 1rem; line-height: 1.3; }
.heading-row, .breadcrumb { display: flex; align-items: center; gap: 12px; }
.heading-row { justify-content: space-between; margin-bottom: clamp(20px, 1.625vw, 26px); flex-wrap: wrap; }
.breadcrumb { margin-bottom: 8px; color: var(--muted); }
.breadcrumb a { color: inherit; text-decoration: none; }
.breadcrumb strong { color: #087e89; }
button, a.primary, input, select, textarea, .form-actions a {
  font: inherit;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 16px;
  background: white;
  color: #111b2c;
}
button, a.primary, .form-actions a { cursor: pointer; font-weight: 700; }
.generator :is(button, a, input, select, textarea, .table-wrap):focus-visible { outline: 2px solid #087e89; outline-offset: 2px; }
button:disabled { opacity: .65; cursor: default; }
.generator .primary { background: var(--accent); color: #102c38; border-color: transparent; text-decoration: none; }
.create { display: inline-flex; flex: none; align-items: center; gap: 10px; min-height: var(--control); padding-inline: clamp(17px, 1.75vw, 28px); }
.create svg { width: 22px; height: 22px; }
.metrics { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: clamp(20px, 1.6875vw, 27px); }
.metrics > div { position: relative; isolation: isolate; overflow: hidden; border: 1px solid var(--line); border-radius: 18px; padding: 14px; background: white; }
.metrics > div::after {
  content: '';
  position: absolute;
  z-index: -1;
  right: -15px;
  bottom: -4px;
  width: 108px;
  height: 102px;
  background: #e8f9fa;
  clip-path: polygon(0 38%, 13% 32%, 28% 33%, 100% 0, 100% 34%, 58% 66%, 76% 81%, 79% 87%, 74% 94%, 65% 96%, 42% 89%, 15% 100%, 3% 99%, 0 93%, 3% 85%, 40% 53%, 17% 58%, 5% 53%);
}
.metrics > div:first-child { background: var(--accent); border-color: transparent; }
.metrics > div:first-child::after { background: #ffffff36; }
.metrics span { color: var(--subtle); font-weight: 600; }
.metrics strong { display: block; margin-top: clamp(10px, 1.0625vw, 17px); font-size: clamp(17px, 1.5vw, 24px); }
.metrics > div:first-child span, .metrics > div:first-child strong { color: #102c38; }
.badge[data-status="DRAFT"] { background: #f5f7f9; color: var(--muted); }
.badge[data-status="REVIEW"], .ai-badge { background: #e9fbfc; color: #087e89; }
.badge[data-status="APPROVED"], .badge[data-status="published"] { background: #ecfbf0; color: #16773d; }
.badge[data-status="REJECTED"], .badge[data-status="failed"] { background: #ffe9ea; color: #962627; }
.badge[data-status="scheduled"] { background: #fff4e7; color: #9c4a00; }
.toolbar, .actions, .tabs, .filters { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.toolbar { justify-content: space-between; }
.panel, dialog, .steps { background: var(--panel); border: 1px solid var(--line); border-radius: 18px; }
.panel { padding: var(--gap); box-shadow: 0 12px 32px #0bbac40a; }
.search-box { position: relative; margin: 0; }
.search-box input { min-height: var(--control); padding-left: 56px; border-color: #e1e4e8; font-size: 1rem; }
.search-box > span { position: absolute; pointer-events: none; top: 50%; left: 20px; width: 21px; height: 21px; border: 2px solid currentColor; border-radius: 50%; transform: translateY(-56%); }
.search-box > span::after { content: ''; position: absolute; right: -5px; bottom: -3px; width: 8px; height: 2px; background: currentColor; transform: rotate(48deg); }
.list-toolbar { margin-block: clamp(17px, 1.625vw, 26px); }
.tabs { padding: 8px; border: 1px solid var(--line); border-radius: 40px; gap: 0; }
.tabs button { border: 0; border-radius: 32px; padding: 8px 14px; font-size: 1rem; }
.tabs button:not(.primary) { color: var(--muted); font-weight: 500; }
.filters { gap: clamp(10px, 1.6875vw, 27px); }
.filters select { width: auto; min-height: var(--control); border-color: #e1e4e8; max-width: 220px; }
.table-wrap { overflow: auto; padding-bottom: 26px; }
.table-wrap::-webkit-scrollbar { height: 10px; }
.table-wrap::-webkit-scrollbar-track { border-radius: 10px; background: #f0f3f7; }
.table-wrap::-webkit-scrollbar-thumb { border-radius: 10px; background: var(--accent); }
table { table-layout: fixed; border-spacing: 0; text-align: left; width: 100%; min-width: 960px; }
.thumbnail-col { width: 16%; }
.extra-col { width: 12%; }
.product-col, .status-col { width: 12%; }
.source-col { width: 9%; }
th, td { padding-inline: 10px; vertical-align: middle; }
th { text-transform: none; letter-spacing: normal; color: #111b2c; height: 44px; background: #e9fbfc; font-size: .875rem; white-space: nowrap; }
th:first-child { border-radius: 17px 0 0 17px; }
th:last-child { border-radius: 0 17px 17px 0; }
td { height: 76px; border-bottom: 1px solid #e6e8eb; color: #34445a; font-weight: 600; }
.thumb-card { display: flex; align-items: center; gap: 13px; width: min(100%, 240px); padding: 12px; border: 1px solid var(--line); border-radius: 13px; }
.generator .thumb { flex: none; width: clamp(44px, 4.1875vw, 67px); height: clamp(44px, 3.875vw, 62px); object-fit: cover; border-radius: 4px; }
.thumb-card small, .excerpt { display: block; color: var(--subtle); font-weight: 400; margin-top: 3px; }
.badge { display: inline-block; white-space: nowrap; padding: 7px 17px; border-radius: 20px; font-size: .95em; font-weight: 700; background: #f0f6f8; color: #34445a; }
.title-button { padding: 0; border: 0; text-align: left; color: inherit; font-weight: inherit; }
.title-button:hover { text-decoration: underline; }
.excerpt { max-width: 245px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pagination, .pagination > div, .pagination label { display: flex; align-items: center; flex-wrap: wrap; gap: clamp(10px, 1.125vw, 18px); }
.pagination { justify-content: space-between; margin-top: 26px; color: var(--muted); }
.pagination label { margin: 0; font-weight: 400; }
.pagination select { width: auto; min-height: 42px; }
.pagination button { border: 0; border-radius: 99px; background: #e9fbfc; color: #087e89; }
.pagination button:disabled { background: #f5f7f9; color: var(--muted); }
.pagination button span { font-size: 1.25em; }
.steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; padding: 0; margin: 0 0 clamp(20px, 1.6875vw, 27px); overflow: hidden; color: var(--subtle); font-weight: 700; }
.steps li { position: relative; display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 10px 12px; font-size: 1rem; }
.steps li:not(:last-child)::after { content: ''; position: absolute; inset: 0 -1px 0 auto; width: 24px; background: var(--line); clip-path: polygon(0 0, 1.5px 0, 100% 50%, 1.5px 100%, 0 100%, calc(100% - 1.5px) 50%); }
.steps li span { display: grid; flex: none; place-items: center; width: 30px; aspect-ratio: 1; border: 1px solid #d5e0e9; border-radius: 50%; font-size: .8em; }
.steps .current, .steps .complete { color: #087e89; }
.steps .current span { border-color: var(--line); }
.steps .complete { background: #f2fcfc; }
.steps .complete span { background: #087e89; color: white; border-color: transparent; }
.pulse-loading{display:grid;min-height:220px;place-content:center;justify-items:center;text-align:center;color:var(--muted)}
.preview-image { position: relative; }
.preview-loading { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; border-radius: inherit; background: #0f172a99; color: white; font-weight: 700; }
.preview-loading .loading-brand { width: clamp(44px, 7vw, 80px); height: auto; aspect-ratio: 1; }
.loading-brand{display:flex;align-items:center;justify-content:center;width:108px;height:108px;border:1px solid #9bedf4;border-radius:50%;background:#e9fcff;animation:pulse-halo 1.8s ease-in-out infinite}
.loading-brand img{width:76%;height:auto;animation:pulse-beat 1.8s ease-in-out infinite}
@keyframes pulse-halo{0%,100%{box-shadow:0 0 0 3px #00b8d12e}65%{box-shadow:0 0 0 19px #00b8d100}}
@keyframes pulse-beat{0%,100%{transform:scale(1)}30%{transform:scale(1.24)}55%{transform:scale(1.05)}}
@media(prefers-reduced-motion:reduce){.loading-brand,.loading-brand img{width:76%;height:auto;animation:none}.steps::after,.steps li,.steps li span{transition:none}}

.columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); align-items: start; }
h2 { font-size: clamp(19px, 1.5vw, 24px); margin: 0 0 clamp(20px, 2.25vw, 36px); }
.panel h2 { display: flex; align-items: center; flex-wrap: wrap; gap: clamp(9px, 1.125vw, 18px); }
.section-icon { display: grid; flex: none; place-items: center; width: clamp(32px, 2.75vw, 44px); aspect-ratio: 1; border-radius: 50%; background: #e9fbfc; color: #087e89; }
.section-icon b { display: grid; place-items: center; width: 22px; aspect-ratio: 1; border-radius: 50%; background: #087e89; color: white; font-size: 14px; font-weight: 700; }
.section-icon svg { width: 55%; height: 55%; }
.setup, .tweak { display: block; }
fieldset { padding: 0; border: 0; margin: 0; }
label { display: grid; gap: 12px; font-size: .875rem; font-weight: 600; color: var(--muted); min-width: 0; }
label input, label select, label textarea { width: 100%; min-width: 0; font-size: clamp(14px, 1vw, 16px); font-weight: 400; }
label select { min-height: var(--control); }
textarea { min-height: clamp(110px, 8.125vw, 130px); resize: vertical; line-height: 1.55; padding: 14px 18px; }
::placeholder { color: var(--subtle); opacity: 1; }
label small { font-weight: 400; }
label em { color: #c82838; font-style: normal; }
.setup-fields, .preferences { display: grid; gap: var(--gap); }
.setup-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-bottom: var(--gap); }
.preferences { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: var(--gap); }
.field-heading { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
.actions { justify-content: flex-end; margin-top: 16px; }
.form-actions { margin-top: var(--gap); padding-top: var(--gap); border-top: 1px solid #e4e7ea; gap: clamp(12px, 1.625vw, 26px); }
.form-actions > :is(button, a) { padding: clamp(12px, 1.0625vw, 17px) clamp(18px, 2.1875vw, 35px); font-size: .875rem; }
.form-actions > :not(.primary) { color: var(--muted); text-decoration: none; }
.ai-badge { margin-left: auto; }
.tweak > p { margin-bottom: var(--gap); }
.regenerate { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: var(--control); margin-top: var(--gap); color: var(--muted); background: #f6f8fa; font-size: 1rem; }
.generator img { display: block; max-width: 100%; border-radius: 12px; }
.preview-image > img { display: block; width: 100%; }
.preview-caption { margin-top: var(--gap); }
.preview-caption h3 { display: flex; justify-content: space-between; align-items: center; margin: 0 0 12px; color: var(--muted); font-size: clamp(15px, 1.125vw, 18px); }
.preview-caption button { padding: 4px 0 4px 8px; border: 0; color: #087e89; font-size: .8em; }
.preview-caption p { background: #f6f8fa; border: 1px solid var(--line); border-radius: 12px; margin: 0; padding: 14px 18px; line-height: 1.55; }
.inset { padding: 13px; background: #f0f8fa; border-radius: 12px; margin-top: 14px; }
.inset h3 { margin: 0; font-size: 1rem; display: flex; gap: 6px; align-items: center; justify-content: space-between; }
.inset button { padding: 5px 8px; }
.caption { white-space: pre-wrap; overflow-wrap: anywhere; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 10px; margin-bottom: 0; }
dt { font-weight: 750; }
dd { margin: 0; }
.empty { text-align: left; color: var(--muted); }
.error { background: #ffeff0; color: #8e2331; padding: 12px; border-radius: 10px; }
dialog{width:min(1060px,94vw);max-height:90vh;overflow:auto}dialog::backdrop{background:#12323d80}.history{padding-left:20px}.history small{color:var(--muted)}
@media (max-width: 1000px) {
  .review-columns { grid-template-columns: 1fr; }
  .preferences { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 740px) {
  .columns, .setup-fields { grid-template-columns: 1fr; }
  .metrics { grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); }
  .steps li { flex-direction: column; justify-content: center; text-align: center; }
  .steps li:not(:last-child)::after { width: 10px; }
  .tabs { border-radius: 16px; }
}

.comment-dialog{width:min(640px,94vw)}.comment-dialog>button{margin-top:12px}

.detail-dialog{padding:0;border-color:#c8edf3;box-shadow:0 24px 75px #0c34464a}
.detail-top{position:sticky;z-index:2;top:0;display:flex;align-items:center;gap:12px;padding:16px clamp(14px,3vw,26px);background:linear-gradient(105deg,#e8fbff,#fff 75%);border-bottom:1px solid var(--line)}
.detail-top h2{margin:0;flex:1}.detail-icon,.detail-close{display:grid;place-items:center;flex:none;width:40px;height:40px;border-radius:12px;background:#d7f8fc;color:#00798c;font-size:1.35rem;padding:0}
.detail-content{padding:clamp(14px,3vw,26px);align-items:start;gap:clamp(14px,3vw,26px)}
.detail-preview{margin:0;min-width:0;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#f0fbfd}
.detail-preview img{width:100%;max-height:62vh;object-fit:contain;border-radius:0}
.detail-preview figcaption{display:flex;justify-content:center;padding:12px}
.detail-preview a{padding:8px 12px;border-radius:10px;background:#fff;color:#00798c;font-weight:750;text-decoration:none}
.detail-info{min-width:0}.detail-name{font-size:clamp(1.2rem,2.6vw,1.65rem);line-height:1.25;margin:0}.detail-meta{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.detail-meta div{padding:7px 10px;border-radius:9px;background:#eff9fb}.detail-meta dt{font-size:.75rem;color:var(--muted)}.detail-meta dd{font-weight:750;overflow-wrap:anywhere}
.detail-info .inset{border:1px solid #e1f0f3}.detail-info code{overflow-wrap:anywhere}.detail-info .history{display:flex;flex-wrap:wrap;gap:10px;padding:0;list-style:none}.detail-info .history li{border-left:3px solid var(--cyan);padding-left:9px}.detail-info .history small{display:block}
@media(max-width:460px){.detail-icon{display:none}.detail-top{gap:6px}.detail-top .badge{white-space:normal}.detail-info .actions{align-items:stretch}.detail-info .actions input{max-width:100%}}
.slide-picker{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;padding:9px}.slide-picker button{padding:5px 10px}.slide-picker button[aria-pressed="true"]{background:#d7f8fc;border-color:#00b8d1;color:#00788b}
.result-slides button{display:grid;gap:4px;justify-items:center;font-size:.75rem}.result-slides img{width:48px;height:48px;object-fit:cover;border-radius:6px}
</style>
