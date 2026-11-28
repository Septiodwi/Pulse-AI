<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { api } from '../lib/api'
import { auth } from '../lib/auth'
import { platformLogo, platformName } from '../lib/accounts'

interface Entry {
  id: string
  title: string
  caption: string | null
  productId: string
  productName: string
  createdAt?: string | null
  at: string
  status: string
  platforms: string[]
  confirmed: boolean
  scheduled: boolean
}

const timezone = 'Asia/Jakarta'
const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone })
const clock = new Intl.DateTimeFormat('id-ID', { timeZone: timezone, hour: '2-digit', minute: '2-digit' })
const month = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
const key = (date: Date) => date.toISOString().slice(0, 10)
const dayMs = 86_400_000
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * dayMs)
const sunday = (date: Date) => addDays(date, -date.getUTCDay())
const monthStart = (date: Date, offset = 0) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))
const today = ref(dateKey.format(new Date()))
const anchor = ref(new Date(today.value))
const mode = ref<'month' | 'week' | 'day'>(window.matchMedia('(max-width: 700px)').matches ? 'day' : 'month')
const items = ref<Entry[]>([])
const selected = ref<Entry>()
const detailDialog = ref<HTMLDialogElement>()
const detailDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: timezone, dateStyle: 'full', timeStyle: 'short',
})

const dayTitle = new Intl.DateTimeFormat('id-ID', { timeZone: timezone, dateStyle: 'full' })
const selectedDayCount = computed(() => {
  const item = selected.value
  if (!item) return 0
  return days.value.find(day => day.key === dateKey.format(new Date(item.at)))?.entries.length ?? 0
})

interface Comment {
  id: string
  text: string | null
  author_username: string | null
  commented_at: string
}

const images = ref<string[]>([])
const imageIndex = ref(0)
const imageStatus = ref('')
const comments = ref<Comment[]>([])
const commentsLoading = ref(false)
const commentsError = ref('')
const commentsAvailable = ref(false)
const nextCursor = ref<string | null>(null)
let detailRequest: AbortController | undefined

function closeDetails() {
  detailRequest?.abort()
  selected.value = undefined
}
onBeforeUnmount(closeDetails)

async function openDetails(item: Entry) {
  detailRequest?.abort()
  const request = new AbortController()
  detailRequest = request
  selected.value = item
  images.value = []
  imageIndex.value = 0
  imageStatus.value = 'Memuat gambar…'
  comments.value = []
  nextCursor.value = null
  commentsError.value = ''
  commentsAvailable.value = false
  commentsLoading.value = false
  await nextTick()
  detailDialog.value?.showModal()
  void readComments()
  try {
    const data = await api<{ images: string[] }>(`/content/${item.id}/calendar-images`, { signal: request.signal })
    if (request.signal.aborted) return
    images.value = data.images
    imageStatus.value = data.images.length ? '' : 'Gambar belum tersedia.'
  } catch {
    if (!request.signal.aborted) imageStatus.value = 'Gambar gagal dimuat.'
  }
}

async function readComments(cursor?: string) {
  const item = selected.value
  const request = detailRequest
  if (!item || !request || commentsLoading.value) return
  if (item.confirmed && !['published', 'partial'].includes(item.status)) return
  commentsLoading.value = true
  commentsError.value = ''
  try {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
    const data = await api<{ status: string; comments: Comment[]; nextCursor: string | null }>(
      `/content/${item.id}/comments${query}`, { signal: request.signal, cache: 'no-store' },
    )
    if (request.signal.aborted) return
    commentsAvailable.value = ['published', 'partial'].includes(data.status)
    comments.value = cursor ? [...comments.value, ...data.comments] : data.comments
    nextCursor.value = data.nextCursor
  } catch {
    if (!request.signal.aborted) commentsError.value = 'Komentar gagal dimuat dari Tebar.'
  } finally {
    if (!request.signal.aborted) commentsLoading.value = false
  }
}
const product = ref('')
const platform = ref('')
const status = ref('')
const search = ref('')
const loading = ref(true)
const error = ref('')
const revision = ref(0)
const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const labels: Record<string, string> = {
  scheduled: 'Terjadwal', published: 'Sudah terbit', partial: 'Terbit sebagian',
  publishing: 'Sedang terbit', failed: 'Gagal', canceled: 'Dibatalkan',
  draft: 'Draft di Tebar', unknown: 'Perlu diperiksa',
}
const state = (item: Entry) => item.confirmed && Object.hasOwn(labels, item.status) ? item.status : 'unknown'
const start = computed(() => mode.value === 'day' ? anchor.value
  : sunday(mode.value === 'week' ? anchor.value : monthStart(anchor.value)))
const end = computed(() => mode.value === 'week' ? addDays(start.value, 7)
  : mode.value === 'day' ? addDays(start.value, 1)
  : addDays(sunday(addDays(monthStart(anchor.value, 1), -1)), 7))
const period = computed(() => mode.value === 'week'
  ? `${fullDate.format(start.value)} – ${fullDate.format(addDays(end.value, -1))}`
  : mode.value === 'day' ? fullDate.format(anchor.value) : month.format(anchor.value))
const range = computed(() => new URLSearchParams({
  from: new Date(`${key(mode.value === 'month' ? monthStart(anchor.value) : start.value)}T00:00:00+07:00`).toISOString(),
  to: new Date(`${key(mode.value === 'month' ? monthStart(anchor.value, 1) : end.value)}T00:00:00+07:00`).toISOString(),
}).toString())

watch([range, revision], async ([query], previous, cleanup) => {
  const request = new AbortController()
  cleanup(() => request.abort())
  if (query !== previous?.[0]) items.value = []
  loading.value = true
  error.value = ''
  try {
    const result = await api<{ items: Entry[] }>(`/content/calendar?${query}`, { signal: request.signal })
    if (!request.signal.aborted) items.value = result.items
  } catch (cause) {
    if (!request.signal.aborted) error.value = (cause as Error).message
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}, { immediate: true })

const products = computed(() => [...new Map(items.value.map((item) => [item.productId, item.productName]))])
const platforms = computed(() => [...new Set(items.value.flatMap((item) => item.platforms))].sort())
const visible = computed(() => items.value.filter((item) =>
  (!product.value || product.value === item.productId) &&
  (!platform.value || item.platforms.includes(platform.value)) &&
  (!status.value || status.value === state(item)) &&
  `${item.title} ${item.productName}`.toLowerCase().includes(search.value.trim().toLowerCase()),
))
const counts = computed(() => [
  ['scheduled', items.value.filter((item) => state(item) === 'scheduled').length],
  ['published', items.value.filter((item) => state(item) === 'published').length],
  ['attention', items.value.filter((item) => ['unknown', 'failed', 'partial'].includes(state(item))).length],
] as const)
const days = computed(() => {
  const grouped = new Map<string, Entry[]>()
  for (const item of visible.value) {
    const date = dateKey.format(new Date(item.at))
    const entries = grouped.get(date) ?? []
    entries.push(item)
    grouped.set(date, entries)
  }
  return Array.from({ length: (end.value.getTime() - start.value.getTime()) / dayMs }, (_, index) => {
    const date = addDays(start.value, index)
    return { key: key(date), date, entries: grouped.get(key(date)) ?? [] }
  })
})
function showDay(date: Date) {
  anchor.value = date
  mode.value = 'day'
}

function move(direction: number) {
  anchor.value = mode.value === 'month' ? monthStart(anchor.value, direction)
    : addDays(anchor.value, direction * (mode.value === 'week' ? 7 : 1))
}

function goToday() {
  today.value = dateKey.format(new Date())
  anchor.value = new Date(today.value)
}
</script>

<template>
  <section class="calendar">
    <header class="heading">
      <div>
        <h1>Content Plan</h1>
        <p>Pantau jadwal unggah dan status publikasi media sosial</p>
      </div>
      <RouterLink class="action" :to="auth.isAdmin.value ? '/content/new' : '/content'">
        <DashboardIcon v-if="auth.isAdmin.value" name="add" />
        {{ auth.isAdmin.value ? 'Buat Konten Baru' : 'Buka Content Idea Generator' }}
      </RouterLink>
    </header>

    <div class="summary" aria-label="Ringkasan periode kalender">
      <article v-for="[name, count] in counts" :key="name" :data-state="name">
        <span>{{ name === 'attention' ? 'Perlu Perhatian' : name === 'published' ? 'Sudah Terbit' : labels[name] }}</span>
        <strong>{{ loading || error ? '–' : count }} konten</strong>
        <svg viewBox="0 0 120 108" aria-hidden="true">
          <path d="M115 11C84 29 55 51 19 58c-16 3-27 0-14-10 12-9 27-2 40 6 13 9 27 14 34 25 11 19-23 16-43 9-21-7-35 12-27 17 13 8 39-7 55-20l56-53z" fill="currentColor" />
        </svg>
      </article>
    </div>

    <div class="board" :aria-busy="loading">
      <div class="toolbar">
        <div class="period">
          <button class="today-button" type="button" @click="goToday">Hari ini</button>
          <button class="arrow" type="button" aria-label="Periode sebelumnya" @click="move(-1)"></button>
          <button class="arrow next" type="button" aria-label="Periode berikutnya" @click="move(1)"></button>
        </div>
        <h2>{{ period }}</h2>
        <div class="view-options" aria-label="Tampilan kalender">
          <button v-for="option in [{ id: 'month', label: 'Bulan' }, { id: 'week', label: 'Minggu' }, { id: 'day', label: 'Harian' }] as const"
            :key="option.id" type="button" :aria-pressed="mode === option.id" @click="mode = option.id">{{ option.label }}</button>
        </div>
      </div>
      <div class="filters">
        <label class="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="8.5" /><path d="m17 17 5 5" />
          </svg>
          <input v-model="search" type="search" aria-label="Cari konten" placeholder="Cari judul atau produk ..." />
        </label>
        <select v-model="product" aria-label="Produk">
          <option value="">Semua Produk</option>
          <option v-if="product && !products.some(([id]) => id === product)" :value="product">Produk terpilih</option>
          <option v-for="[id, name] in products" :key="id" :value="id">{{ name }}</option>
        </select>
        <select v-model="platform" aria-label="Platform">
          <option value="">Semua Platform</option>
          <option v-if="platform && !platforms.includes(platform)" :value="platform">{{ platformName(platform) }}</option>
          <option v-for="name in platforms" :key="name" :value="name">{{ platformName(name) }}</option>
        </select>
        <select v-model="status" aria-label="Status">
          <option value="">Semua Status</option>
          <option v-for="(label, value) in labels" :key="value" :value="value">{{ label }}</option>
        </select>
      </div>
      <p v-if="error" class="feedback error" role="alert">{{ error }} <button type="button" @click="revision++">Segarkan</button></p>
      <p v-else-if="loading" class="feedback" role="status">Memuat kalender…</p>
      <p v-else-if="!visible.length" class="feedback" role="status">
        {{ items.length ? 'Tidak ada konten yang cocok dengan filter.' : 'Belum ada jadwal publikasi untuk periode ini.' }}
      </p>

      <div v-if="!error && (mode !== 'day' || visible.length)" class="calendar-scroll"
        :tabindex="mode === 'day' ? undefined : 0" :role="mode === 'day' ? undefined : 'region'"
        :aria-label="mode === 'day' ? undefined : 'Kisi kalender publikasi'">
        <div :class="mode === 'day' ? 'day' : 'grid'" :data-mode="mode">
          <div v-for="day in mode === 'day' ? [] : weekdays" :key="day" class="weekday">{{ day }}</div>
          <section v-for="day in days" :key="day.key" class="day"
            :class="{ today: day.key === today, outside: mode !== 'week' && day.date.getUTCMonth() !== anchor.getUTCMonth() }"
            :aria-label="fullDate.format(day.date)">
            <h3 :aria-current="day.key === today ? 'date' : undefined">
              {{ mode === 'day' ? fullDate.format(day.date) : day.date.getUTCDate() }}
            </h3>
            <div v-if="day.entries.length" class="entries">
              <button v-for="item in (mode === 'month' ? day.entries.slice(0, 1) : day.entries)" :key="item.id" type="button" class="entry" :data-state="state(item)"
                aria-haspopup="dialog" @click="openDetails(item)">
                <span class="meta">
                  <time :datetime="item.at">{{ clock.format(new Date(item.at)) }}</time>
                  <span class="platforms">
                    <template v-for="name in item.platforms" :key="name">
                      <img v-if="platformLogo(name)" :src="platformLogo(name)" :alt="platformName(name)" :title="platformName(name)" />
                      <span v-else>{{ platformName(name) }}</span>
                    </template>
                  </span>
                </span>
                <strong class="entry-title">{{ item.title }}</strong>
                <span class="product">{{ item.productName }}</span>
                <span class="state">{{ state(item) === 'published' ? 'Diposting' : state(item) === 'scheduled' ? 'Dijadwalkan' : labels[state(item)] }}</span>
              </button>
              <button v-if="mode === 'month' && day.entries.length > 1" type="button" class="more" @click="showDay(day.date)">
                {{ day.entries.length - 1 }}+ lainnya
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>

    <dialog ref="detailDialog" class="schedule-dialog" aria-labelledby="schedule-title" @close="closeDetails">
      <div v-if="selected" class="schedule-detail" :data-state="state(selected)">
        <header>
          <h2 id="schedule-title">{{ dayTitle.format(new Date(selected.at)) }}</h2>
          <span class="schedule-count" :aria-label="`${selectedDayCount} konten pada tanggal ini`">{{ selectedDayCount }}</span>
          <form method="dialog">
            <button type="submit" class="close-detail" aria-label="Tutup detail jadwal" autofocus>×</button>
          </form>
        </header>
        <div class="schedule-scroll" tabindex="0" role="region" aria-label="Detail konten">
          <article class="schedule-card">
            <div class="schedule-summary">
              <h3>{{ selected.title }}</h3>
              <p v-if="selected.caption">{{ selected.caption }}</p>
            </div>
            <dl>
              <div>
                <dt>Waktu Dibuat</dt>
                <dd>
                  <time v-if="selected.createdAt && Number.isFinite(Date.parse(selected.createdAt))" :datetime="selected.createdAt">
                    {{ detailDate.format(new Date(selected.createdAt)) }}
                  </time>
                  <span v-else>—</span>
                </dd>
              </div>
              <div><dt>Produk</dt><dd>{{ selected.productName }}</dd></div>
              <div class="schedule-full"><dt>Judul Konten</dt><dd>{{ selected.title }}</dd></div>
              <div class="schedule-full"><dt>Caption</dt><dd class="detail-caption">{{ selected.caption || '—' }}</dd></div>
              <div>
                <dt>Publikasi</dt>
                <dd><span class="schedule-status">{{ state(selected) === 'scheduled' ? 'Dijadwalkan' : labels[state(selected)] }}</span></dd>
              </div>
              <div>
                <dt>Platform</dt>
                <dd class="detail-platforms">
                  <span v-for="name in selected.platforms" :key="name">
                    <img v-if="platformLogo(name)" :src="platformLogo(name)" alt="" />
                    {{ platformName(name) }}
                  </span>
                  <span v-if="!selected.platforms.length">—</span>
                </dd>
              </div>
            </dl>
            <section class="schedule-caption schedule-media">
              <h3>Gambar</h3>
              <p v-if="imageStatus" role="status">{{ imageStatus }}</p>
              <template v-else-if="images.length">
                <img :src="images[imageIndex]" :alt="`${selected.title} · Gambar ${imageIndex + 1}`" />
                <div v-if="images.length > 1" class="media-controls">
                  <button type="button" :disabled="imageIndex === 0" @click="imageIndex--">Sebelumnya</button>
                  <span aria-live="polite">{{ imageIndex + 1 }} / {{ images.length }}</span>
                  <button type="button" :disabled="imageIndex === images.length - 1" @click="imageIndex++">Berikutnya</button>
                </div>
              </template>
            </section>
            <section class="schedule-caption">
              <h3>{{ selected.scheduled ? 'Jadwal unggah' : 'Waktu persetujuan' }}</h3>
              <p><time :datetime="selected.at">{{ detailDate.format(new Date(selected.at)) }} WIB</time></p>
            </section>
            <section class="schedule-caption schedule-comments">
              <h3>Komentar</h3>
              <p v-if="commentsLoading" role="status">Memuat komentar…</p>
              <p v-else-if="commentsError" role="alert">{{ commentsError }}</p>
              <p v-else-if="!commentsAvailable">Komentar tersedia setelah konten terbit.</p>
              <p v-else-if="!comments.length">Belum ada komentar tersinkron.</p>
              <ul v-if="comments.length">
                <li v-for="comment in comments" :key="comment.id">
                  <b>{{ comment.author_username || 'Pengguna' }}</b>
                  <p>{{ comment.text || 'Komentar tanpa teks' }}</p>
                </li>
              </ul>
              <button v-if="commentsError || nextCursor" type="button" :disabled="commentsLoading"
                @click="readComments(nextCursor ?? undefined)">{{ commentsError ? 'Coba lagi' : 'Muat komentar lainnya' }}</button>
            </section>
          </article>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.calendar {
  --navy: #131c2c;
  --line: #e2e5e9;
  --muted: #506176;
  --teal: #087d89;
  --gradient: linear-gradient(105deg, #61c9d1, #19a5b7);
  --board-padding: clamp(12px, 1.3vw, 18px);
  color: var(--navy);
}
.heading, .period, .view-options, .filters, .meta, .platforms { display: flex; align-items: center; }
.heading { justify-content: space-between; flex-wrap: wrap; gap: 14px; margin-bottom: 27px; }
.calendar .heading h1 { margin: 0 0 6px; font-size: clamp(1.5rem, 1.25rem + .5vw, 1.875rem); letter-spacing: -.015em; }
.heading p { margin: 0; color: var(--muted); font-size: 1rem; }
.action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 44px;
  padding-inline: clamp(16px, 1.9vw, 30px);
  font-size: .9375rem;
  border-radius: 15px;
  background: var(--gradient);
  color: #101e2a;
  font-weight: 700;
  text-decoration: none;
}
.action svg { width: 22px; height: 22px; }
.summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--board-padding); margin-bottom: var(--board-padding); }
.summary article {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  align-content: center;
  gap: 6px;
  min-height: 78px;
  padding: 12px var(--board-padding);
  border: 1px solid #d9edf0;
  border-radius: 18px;
  background: white;
  box-shadow: 0 6px 28px #144c5c08;
}
.summary article[data-state=scheduled] { background: var(--gradient); border-color: transparent; }
.summary article svg { position: absolute; z-index: -1; right: -1px; bottom: 0; height: 95%; color: #eaf8fa; }
.summary article[data-state=scheduled] svg { color: #fff4; }
.summary span { color: var(--muted); }
.summary article[data-state=scheduled] span { color: inherit; }
.summary strong { font-size: 1.125rem; }
[data-state] { --accent: #516278; --tint: #edf2f7; }
[data-state=scheduled] { --accent: #a04c00; --stripe: #ff901c; --tint: #fdf5ea; }
[data-state=published] { --accent: #157745; --stripe: #20c874; --tint: #ebfbf2; }
[data-state=attention], [data-state=partial], [data-state=unknown] { --accent: #825105; --tint: #fff4db; }
[data-state=failed], [data-state=canceled] { --accent: #9b352f; --tint: #ffefed; }
.board { padding: var(--board-padding); background: white; border-radius: 18px; }
.toolbar { display: grid; grid-template-columns: 20% minmax(0, 1fr) 38%; align-items: center; gap: 12px; padding-bottom: var(--board-padding); border-bottom: 1px solid var(--line); }
.toolbar h2 { margin: 0; text-align: center; font-size: 1.125rem; }
.period, .view-options { gap: clamp(4px, 1vw, 16px); }
.toolbar button, .feedback button, .more { color: inherit; cursor: pointer; background: white; border: 0; }
.toolbar .today-button { margin-right: clamp(0px, 1vw, 16px); min-height: clamp(38px, 3.1vw, 50px); padding-inline: clamp(10px, 1.6vw, 26px); border: 1px solid #17a9b9; border-radius: 13px; color: var(--teal); font-weight: 700; white-space: nowrap; }
.arrow { display: grid; place-items: center; width: 37px; height: 40px; border-radius: 8px; flex: none; }
.arrow::before { content: ''; width: 11px; height: 11px; border: solid currentColor; border-width: 0 0 2px 2px; transform: rotate(45deg); }
.arrow.next::before { transform: rotate(225deg); }
.view-options { gap: 4px; padding: clamp(4px, .5vw, 8px); border: 1px solid #dceef0; border-radius: 999px; }
.view-options button { flex: 1; min-height: 36px; padding: 4px; border-radius: inherit; color: var(--muted); font-size: .875rem; }
.toolbar button:hover, .feedback button:hover, .more:hover { background: #e9fbfc; }
.view-options button[aria-pressed=true] { color: #101e2a; background: var(--gradient); font-weight: 700; }
.filters { gap: var(--board-padding); flex-wrap: wrap; margin-block: var(--board-padding); }
.search { position: relative; flex: 1 1 220px; min-width: 0; }
.search svg { position: absolute; top: 50%; left: 18px; width: 24px; height: 24px; transform: translateY(-50%); pointer-events: none; }
.filters input, .filters select { min-height: 44px; border-color: var(--line); border-radius: 14px; color: var(--navy); }
.filters input { padding-left: 56px; font-size: 1rem; }
.filters input::placeholder { color: #687c91; }
.filters select { width: auto; max-width: min(100%, 15rem); padding-inline: 16px 28px; appearance: none; background: white url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='%23506176' stroke-width='1.5'/%3E%3C/svg%3E") right 15px center / 12px 8px no-repeat; }
@media (min-width: 1101px) {
  .filters select { width: 14.9%; text-overflow: ellipsis; }
  .filters select:nth-of-type(2) { width: 15.8%; }
  .filters select:nth-of-type(3) { width: 14.55%; }
}
.feedback { margin: 0 0 10px; color: var(--muted); font-size: .875rem; }
.feedback.error { color: #822c21; }
.feedback button { border: 1px solid var(--line); border-radius: 8px; padding: 5px 10px; }
.calendar-scroll { overflow: auto; }
.calendar-scroll:focus-visible { outline: 2px solid #087a91; outline-offset: 2px; }
.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); min-width: 700px; border: solid var(--line); border-width: 1px 0 0 1px; }
.weekday, .grid .day { border: solid var(--line); border-width: 0 1px 1px 0; }
.weekday { padding: 12px 13px; background: #f6f7f9; color: var(--muted); }
.day { min-width: 0; padding: clamp(8px, .85vw, 13px); }
.grid .day { display: flex; flex-direction: column; justify-content: space-between; gap: 4px; min-height: 100px; }
.grid[data-mode=week] .day { min-height: 230px; }
.day.outside { background: #f6f7f9; color: #677a90; }
.day.today { background: #e9fbfc; box-shadow: inset 0 0 0 2px #81d5df; }
.day h3 { margin: 3px 0 0; font-size: 1.125rem; }
.entries { display: grid; gap: 4px; min-width: 0; }
.entry { min-width: 0; display: grid; gap: 3px; padding: 6px; text-align: left; cursor: pointer; border: 0; border-left: 4px solid var(--stripe, var(--accent)); border-radius: 7px; background: var(--tint); color: var(--navy); }
.entry:hover .entry-title { text-decoration: underline; }
.meta { justify-content: space-between; gap: 5px; color: var(--muted); font-size: .65rem; }
.platforms { gap: 3px; flex-wrap: wrap; justify-content: flex-end; }
.platforms img { width: 12px; height: 12px; }
.entry-title, .product { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.entry-title { font-size: .72rem; }
.product, .state, .more { font-size: .65rem; }
.product, .more { color: var(--muted); }
.state { color: var(--accent); font-weight: 700; }
.more { background: transparent; border-radius: 6px; min-height: 22px; }
.agenda .day { padding: 14px; border: 1px solid var(--line); border-radius: 12px; }
.agenda .entries { margin-top: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); }
.agenda .entry-title { white-space: normal; font-size: .875rem; }
.agenda .meta, .agenda .state, .agenda .product { font-size: .75rem; }
.schedule-dialog {
  --detail-padding: clamp(12px, 4vw, 24px);
  width: min(590px, calc(100% - 24px));
  max-height: calc(100dvh - 32px);
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 16px;
  background: white;
  color: #0f172a;
  box-shadow: 0 20px 70px #0c22383d;
}
.schedule-dialog::backdrop { background: #102c4566; }
.schedule-detail { display: flex; flex-direction: column; max-height: inherit; }
.schedule-detail header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-inline: var(--detail-padding);
  padding-block: var(--detail-padding) 11px;
  border-bottom: 1px solid #dfe5ee;
}
.schedule-detail h2 { margin: 0; font-size: clamp(1rem, 3vw, 1.1875rem); }
.schedule-detail form { margin-left: auto; }
.schedule-count {
  display: grid;
  place-items: center;
  min-width: 40px;
  min-height: 40px;
  padding-inline: 6px;
  border-radius: 8px;
  background: #e9fbfc;
  color: #087d89;
  font-weight: 700;
}
.close-detail { width: 42px; height: 42px; padding: 0; border: 0; border-radius: 8px; background: white; color: #607189; font-size: 2rem; cursor: pointer; }
.close-detail:hover { background: #e1f8fb; }
.schedule-scroll {
  min-height: 0;
  margin: var(--detail-padding) 6px var(--detail-padding) var(--detail-padding);
  padding-right: 7px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-color: #28adbf #eef3f7;
}
.schedule-card { padding: var(--detail-padding); border: 1px solid #dfe5ee; border-radius: 13px; }
.schedule-summary { padding-bottom: 30px; border-bottom: 1px solid #dfe5ee; }
.schedule-summary h3, .schedule-summary p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.schedule-summary h3 { margin: 0; font-size: 1.25rem; }
.schedule-summary p { margin: 6px 0 0; color: #607189; }
.schedule-detail dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; margin: 0; padding-top: 30px; }
.schedule-full { grid-column: 1 / -1; }
.schedule-detail dt, .schedule-caption h3 { margin: 0 0 8px; color: #607189; font-size: .9375rem; font-weight: 500; }
.schedule-detail dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.detail-caption { white-space: pre-wrap; }
.schedule-status { display: inline-block; padding: 7px 16px; border-radius: 999px; background: var(--tint); color: var(--accent); }
.detail-platforms { display: flex; flex-wrap: wrap; gap: 8px; color: #415169; }
.detail-platforms span { display: inline-flex; align-items: center; gap: 10px; }
.detail-platforms img { width: 24px; height: 24px; }
.schedule-caption { margin-top: 24px; }
.schedule-caption p { margin: 0; color: var(--muted); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
.schedule-media > img { display: block; width: 100%; height: auto; border-radius: 12px; background: #f3fafc; }
.media-controls{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
.media-controls button,.schedule-comments button{padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:white;color:var(--navy);cursor:pointer}
.media-controls button:disabled,.schedule-comments button:disabled{opacity:.5;cursor:default}
.schedule-comments ul{display:grid;gap:10px;margin:10px 0;padding:0;list-style:none}
.schedule-comments li{padding:10px;border-radius:8px;background:#f3fafc}
@media (max-width: 1100px) {
  .filters { gap: 10px; }
  .filters select { padding-inline: 10px 28px; }
}
@media (max-width: 700px) {
  .heading { margin-bottom: 16px; }
  .summary { gap: 7px; }
  .summary article { padding: 9px; }
  .summary span { font-size: .75rem; }
  .toolbar { grid-template-columns: 1fr 1fr; }
  .view-options { grid-column: 1 / -1; }
  .search { flex-basis: 100%; }
}
</style>
