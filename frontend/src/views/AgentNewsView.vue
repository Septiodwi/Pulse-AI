<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { auth } from '../lib/auth'
import { api } from '../lib/api'
import type { AgentNews, AgentNewsExecution, AppSettings, Product } from '../types'

const router=useRouter()
const agents = ref<AgentNews[]>([]), products = ref<Product[]>([])
const summary = reactive({ totalAgents: 0, activeAgents: 0, dataToday: 0, nextSchedule: null as string | null })
const modal = ref(false), step = ref(1), editingId = ref(''), toast = ref<{type:'success'|'error';message:string}|null>(null), loading = ref(true)
const search = ref(''), statusFilter = ref(''), platformFilter = ref(''), productFilter = ref(''), productOpen = ref(false)
const productSelect = ref<HTMLElement | null>(null)
const integrationSettings = ref<AppSettings | null>(null)
const termDraft = reactive({ general: '', instagram: '', tiktok: '', threads: '' })
const days = [{v:1,l:'Sen'},{v:2,l:'Sel'},{v:3,l:'Rab'},{v:4,l:'Kam'},{v:5,l:'Jum'},{v:6,l:'Sab'},{v:0,l:'Min'}]
const defaultForm = () => ({ name:'', description:'', status:'ACTIVE' as const, frequencyMinutes:60, imageMode:'single', imageCount:2, activeDays:[1,2,3,4,5], startTime:'08:00', endTime:'20:00', timezone:'Asia/Jakarta', generalKeywords:[] as string[], productIds:[] as string[], instagram:{enabled:true,hashtags:[] as string[],contentType:'posts',limit:50}, tiktok:{enabled:false,hashtags:[] as string[],limit:100,covers:false,subtitles:false,slideshows:false}, threads:{enabled:false,keywords:[] as string[],limit:50,sort:'RECENT'} })
const form = reactive(defaultForm())
const filteredAgents = computed(() => agents.value.filter((agent) => { const term=search.value.toLowerCase(); return (!term||[agent.name,agent.description,...agent.products.map(p=>p.name),...agent.generalKeywords].some(v=>v.toLowerCase().includes(term)))&&(!statusFilter.value||agent.status===statusFilter.value)&&(!productFilter.value||agent.productIds.includes(productFilter.value))&&(!platformFilter.value||agent.sources.some(s=>s.platform===platformFilter.value&&s.isEnabled)) }))
const pageSize = ref(5)
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(filteredAgents.value.length / pageSize.value)))
const visibleAgents = computed(() => filteredAgents.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

watch([search, statusFilter, platformFilter, productFilter, pageSize], () => { page.value = 1 })
watch(pageCount, (count) => { page.value = Math.min(page.value, count) })

const filterProducts = computed(() => products.value.length ? products.value : [...new Map(
  agents.value.flatMap(agent => agent.products).map(product => [product.id, product]),
).values()])
const selectedProducts = computed(() => products.value.filter((product) => form.productIds.includes(product.id)))

function show(type:'success'|'error',message:string){toast.value={type,message};setTimeout(()=>{toast.value=null},5000)}
function addTerm(target:string[], key:keyof typeof termDraft){const value=termDraft[key].trim().replace(key==='instagram'||key==='tiktok'?/^#+/:'','');if(value&&!target.some(item=>item.toLowerCase()===value.toLowerCase()))target.push(value);termDraft[key]=''}
function removeTerm(target:string[],value:string){target.splice(target.indexOf(value),1)}
function resetForm(){Object.assign(form,defaultForm());editingId.value='';step.value=1;productOpen.value=false;modal.value=true}
function edit(agent:AgentNews){const source=(p:string)=>agent.sources.find(s=>s.platform===p);const ig=source('INSTAGRAM'),tt=source('TIKTOK'),th=source('THREADS');Object.assign(form,{name:agent.name,description:agent.description,status:agent.status,frequencyMinutes:agent.frequencyMinutes,imageMode:(agent.imageCount??1)>1?'carousel':'single',imageCount:Math.max(2,agent.imageCount??1),activeDays:[...agent.activeDays],startTime:agent.startTime,endTime:agent.endTime,timezone:agent.timezone,generalKeywords:[...agent.generalKeywords],productIds:[...agent.productIds],instagram:{enabled:ig?.isEnabled??false,hashtags:[...((ig?.config.hashtags as string[])??[])],contentType:ig?.config.contentType??'posts',limit:ig?.config.maxResultsPerHashtag??50},tiktok:{enabled:tt?.isEnabled??false,hashtags:[...((tt?.config.hashtags as string[])??[])],limit:tt?.config.totalVideos??100,covers:tt?.config.downloadCovers??false,subtitles:tt?.config.downloadSubtitles??false,slideshows:tt?.config.downloadSlideshows??false},threads:{enabled:th?.isEnabled??false,keywords:[...((th?.config.keywords as string[])??[])],limit:th?.config.maxItemsPerKeyword??50,sort:th?.config.sort??'RECENT'}});editingId.value=agent.id;step.value=1;modal.value=true}
function validateStep(){if(step.value===1&&(!form.name.trim()||!form.description.trim()))return 'Nama dan tujuan monitoring wajib diisi';if(step.value===2&&!form.productIds.length)return 'Minimal satu produk harus dipilih';if(step.value===3){if(!form.instagram.enabled&&!form.tiktok.enabled&&!form.threads.enabled)return 'Minimal satu sumber Apify harus aktif';if(form.instagram.enabled&&!form.instagram.hashtags.length)return 'Hashtag Instagram wajib diisi';if(form.tiktok.enabled&&!form.tiktok.hashtags.length)return 'Hashtag TikTok wajib diisi';if(form.threads.enabled&&!form.threads.keywords.length)return 'Keyword Threads wajib diisi'}return ''}
function next(){const error=validateStep();if(error){show('error',error);return}step.value=Math.min(4,step.value+1)}
function payload(){return{name:form.name,description:form.description,status:form.status,frequencyMinutes:Number(form.frequencyMinutes),imageCount:form.imageMode==='carousel'?Number(form.imageCount):1,activeDays:form.activeDays,startTime:form.startTime,endTime:form.endTime,timezone:form.timezone,generalKeywords:form.generalKeywords,productIds:form.productIds,sources:[{platform:'INSTAGRAM',actorId:'apify/instagram-hashtag-scraper',isEnabled:form.instagram.enabled,config:{hashtags:form.instagram.hashtags,contentType:form.instagram.contentType,maxResultsPerHashtag:Number(form.instagram.limit)}},{platform:'TIKTOK',actorId:'clockworks/tiktok-hashtag-scraper',isEnabled:form.tiktok.enabled,config:{hashtags:form.tiktok.hashtags,totalVideos:Number(form.tiktok.limit),downloadCovers:form.tiktok.covers,downloadSubtitles:form.tiktok.subtitles,downloadSlideshows:form.tiktok.slideshows}},{platform:'THREADS',actorId:'watcher.data/search-threads-by-keywords',isEnabled:form.threads.enabled,config:{keywords:form.threads.keywords,maxItemsPerKeyword:Number(form.threads.limit),sort:form.threads.sort}}]}}
async function load(){loading.value=true;try{const [news,productData,settingsData]=await Promise.all([api<{agents:AgentNews[];summary:typeof summary}>('/agent-news'),auth.canAccess('products') ? api<{products:Product[]}>('/products') : undefined, auth.canAccess('settings') ? api<{settings:AppSettings}>('/settings') : undefined]);agents.value=news.agents;Object.assign(summary,news.summary);products.value=productData?.products ?? [];integrationSettings.value=settingsData?.settings ?? null}catch(cause){show('error',cause instanceof Error?cause.message:'Gagal memuat Agent News')}finally{loading.value=false}}
async function save(){const error=validateStep();if(error){show('error',error);return}try{await api(editingId.value?`/agent-news/${editingId.value}`:'/agent-news',{method:editingId.value?'PATCH':'POST',body:JSON.stringify(payload())});modal.value=false;show('success',editingId.value?'Agent News berhasil diperbarui':'Agent News berhasil dibuat');await load()}catch(cause){show('error',cause instanceof Error?cause.message:'Gagal menyimpan Agent News')}}
async function run(agent:AgentNews){try{await api<{execution:AgentNewsExecution}>(`/agent-news/${agent.id}/run`,{method:'POST',body:'{}'});show('success',`${agent.name} masuk antrean monitoring`);await router.push(`/agent-news/${agent.id}?tab=history`)}catch(cause){show('error',cause instanceof Error?cause.message:'Get Now gagal')}}
async function toggle(agent:AgentNews){try{await api(`/agent-news/${agent.id}/status`,{method:'PATCH',body:JSON.stringify({status:agent.status==='ACTIVE'?'PAUSED':'ACTIVE'})});await load()}catch(cause){show('error',cause instanceof Error?cause.message:'Status gagal diubah')}}
async function remove(agent:AgentNews){if(!confirm(`Hapus agent ${agent.name}?`))return;try{await api(`/agent-news/${agent.id}`,{method:'DELETE'});show('success','Agent News dihapus');await load()}catch(cause){show('error',cause instanceof Error?cause.message:'Gagal menghapus agent')}}
const fmt=(value:string|null)=>value?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)):'-'
function closeProductDropdown(event: MouseEvent){if(productOpen.value&&!productSelect.value?.contains(event.target as Node))productOpen.value=false}
onMounted(()=>{document.addEventListener('click',closeProductDropdown);void load()})
onBeforeUnmount(()=>document.removeEventListener('click',closeProductDropdown))
</script>

<template>
  <Transition name="toast"><aside v-if="toast" :class="['news-toast',toast.type]" :role="toast.type==='error'?'alert':'status'">{{ toast.message }}</aside></Transition>
  <section class="news-page">
    <header class="news-header">
      <div>
        <h1>AI Content Intelligence</h1>
        <p>Kelola agent AI untuk memantau tren produk</p>
      </div>
      <button v-if="auth.isAdmin.value" class="create-btn" @click="resetForm"><span aria-hidden="true">＋</span> Buat Agent Baru</button>
    </header>

    <div class="summary-grid">
      <article><span>Total Agent</span><strong>{{ summary.totalAgents }} agent</strong></article>
      <article><span>Agent Aktif</span><strong>{{ summary.activeAgents }} agent</strong></article>
      <article><span>Total Data Hari Ini</span><strong>{{ summary.dataToday }} agent</strong></article>
      <article><span>Jadwal Terdekat</span><strong>{{ fmt(summary.nextSchedule) }}</strong></article>
    </div>

    <div class="news-panel">
      <div class="filters">
        <label class="news-search">
          <span aria-hidden="true"></span>
          <input v-model="search" type="search" aria-label="Cari Agent News" placeholder="Cari agent, produk, atau keyword ..." />
        </label>
        <select v-model="productFilter" aria-label="Filter produk">
          <option value="">Semua Produk</option>
          <option v-for="product in filterProducts" :key="product.id" :value="product.id">{{ product.name }}</option>
        </select>
        <select v-model="platformFilter" aria-label="Filter platform">
          <option value="">Semua Platform</option><option>INSTAGRAM</option><option>TIKTOK</option><option>THREADS</option>
        </select>
        <select v-model="statusFilter" aria-label="Filter status">
          <option value="">Semua Status</option><option value="ACTIVE">Aktif</option><option value="PAUSED">Nonaktif</option>
        </select>
      </div>

      <p v-if="loading" class="empty">Memuat…</p>
      <p v-else-if="!filteredAgents.length" class="empty">Belum ada Agent News.</p>
      <div v-else class="table-scroll" tabindex="0" role="region" aria-label="Daftar agent">
        <table>
          <thead>
            <tr><th>Agent</th><th>Produk</th><th>Sumber</th><th>Keyword / Tag</th><th>Status</th><th>Last Get</th><th>Jadwal Berikutnya</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            <tr v-for="agent in visibleAgents" :key="agent.id">
              <td><b>{{ agent.name }}</b><small :title="agent.description">{{ agent.description }}</small></td>
              <td><b v-for="product in agent.products" :key="product.id">{{ product.name }}</b></td>
              <td><span v-for="source in agent.sources.filter(source => source.isEnabled)" :key="source.platform" class="source-dot">{{ source.platform }}</span></td>
              <td><div class="news-tags"><span v-for="keyword in agent.generalKeywords" :key="keyword" class="pill">{{ keyword }}</span><span v-if="!agent.generalKeywords.length">-</span></div></td>
              <td><span :class="['status', agent.status.toLowerCase()]">{{ agent.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif' }}</span></td>
              <td>{{ fmt(agent.lastSuccessAt) }}</td>
              <td>{{ fmt(agent.nextRunAt) }}</td>
              <td><div class="actions"><button v-if="auth.isAdmin.value" :disabled="agent.status!=='ACTIVE'" :aria-label="`Get Now ${agent.name}`" data-tooltip="Get Now" @click="run(agent)">↻</button><button aria-label="Lihat hasil" data-tooltip="Lihat Hasil" @click="router.push(`/agent-news/${agent.id}?tab=monitoring`)">◉</button><button aria-label="Lihat riwayat" data-tooltip="Lihat Riwayat" @click="router.push(`/agent-news/${agent.id}?tab=history`)">◷</button><button v-if="auth.isAdmin.value" aria-label="Edit agent" data-tooltip="Edit Agent" @click="edit(agent)">✎</button><button v-if="auth.isAdmin.value" :class="{danger:agent.status==='ACTIVE'}" aria-label="Aktifkan atau nonaktifkan" :data-tooltip="agent.status==='ACTIVE'?'Stop Get Data':'Aktifkan Agent'" @click="toggle(agent)">{{agent.status==='ACTIVE'?'■':'▶'}}</button><button v-if="auth.isAdmin.value" class="danger" aria-label="Hapus agent" data-tooltip="Hapus Agent" @click="remove(agent)">♲</button></div></td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="news-pagination">
        <label>Menampilkan:
          <select v-model.number="pageSize" aria-label="Jumlah data per halaman">
            <option v-for="size in [5, 10, 25]" :key="size" :value="size">{{ size }}</option>
          </select>
          dari {{ filteredAgents.length }} data
        </label>
        <div>
          <button type="button" :disabled="page === 1" @click="page--"><span aria-hidden="true">‹</span> Sebelumnya</button>
          <button type="button" :disabled="page === pageCount" @click="page++">Berikutnya <span aria-hidden="true">›</span></button>
        </div>
      </footer>
    </div>
  </section>

  <div v-if="modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Buat Agent News Baru"><form class="wizard" @submit.prevent="save"><header><div class="bot">♧</div><div><h2>{{editingId?'Edit Agent News':'Buat Agent News Baru'}}</h2><p>Pilih produk, kata kunci, sumber Apify, dan jadwal monitoring.</p></div><button type="button" aria-label="Tutup" @click="modal=false">×</button></header><ol class="steps" aria-label="Tahapan pembuatan Agent News"><li v-for="(label,index) in ['Informasi','Produk & Keyword','Sumber Apify','Jadwal & Konfirmasi']" :key="label" :class="{active:step===index+1,done:step>index+1}" :aria-current="step===index+1?'step':undefined"><b>{{index+1}}</b><span>{{label}}</span></li></ol>
      <main>
        <section v-if="step===1" class="step-pane"><label>Nama Agent *<input v-model.trim="form.name" aria-label="Nama Agent" placeholder="AceKid Trend Monitor" required/></label><label>Tujuan Monitoring *<textarea v-model.trim="form.description" aria-label="Tujuan Monitoring" rows="5" placeholder="Memantau tren, hashtag, dan percakapan terkait nutrisi anak." required></textarea></label><label class="toggle-row">Status Agent <input v-model="form.status" type="checkbox" true-value="ACTIVE" false-value="PAUSED"/><span></span><b>{{form.status==='ACTIVE'?'Aktif':'Dijeda'}}</b></label></section>
        <section v-else-if="step===2" class="step-pane"><div class="field"><b>Produk yang Dipantau *</b><div ref="productSelect" class="product-select"><button type="button" aria-label="Pilih produk" :aria-expanded="productOpen" @click="productOpen=!productOpen"><span class="selection-preview"><span v-if="selectedProducts.length" class="selection-avatars"><img v-for="p in selectedProducts.slice(0,3)" :key="p.id" :src="p.productImage" alt=""/></span><span><strong>{{selectedProducts.length?`${selectedProducts.length} produk dipilih`:'Pilih produk'}}</strong><small>{{selectedProducts.length?selectedProducts.map(p=>p.name).join(', '):'Pilih satu atau beberapa produk'}}</small></span></span><i aria-hidden="true">⌄</i></button><div v-if="productOpen" class="product-options"><p>{{products.length}} produk tersedia</p><label v-for="p in products" :key="p.id" :class="{selected:form.productIds.includes(p.id)}"><input v-model="form.productIds" type="checkbox" :value="p.id" :aria-label="p.name"/><img :src="p.productImage" :alt="p.name"/><span><strong>{{p.name}}</strong><small>{{p.productType}}</small></span><i>{{form.productIds.includes(p.id)?'✓':''}}</i></label></div></div><div class="chips"><span v-for="p in selectedProducts" :key="p.id">{{p.name}}</span></div></div><div class="field"><b>Keyword / Tag Umum <small>(opsional)</small></b><div class="tag-entry"><input v-model="termDraft.general" aria-label="Keyword umum" placeholder="#AceKid atau Nutrisi Anak" @keydown.enter.prevent="addTerm(form.generalKeywords,'general')"/><button type="button" @click="addTerm(form.generalKeywords,'general')">Tambah</button></div><div class="chips"><span v-for="term in form.generalKeywords" :key="term">{{term}} <button type="button" @click="removeTerm(form.generalKeywords,term)">×</button></span></div></div></section>
        <section v-else-if="step===3" class="source-list"><aside class="settings-source"><div><strong>Konfigurasi Integrasi</strong><p>LLM, Tebar API, dan Apify API dikelola terpusat melalui menu Synchronize.</p></div><div class="integration-state"><span :class="{ready:integrationSettings?.llm.apiKeyConfigured}">LLM {{integrationSettings?.llm.apiKeyConfigured?'Siap':'Belum siap'}}</span><span :class="{ready:integrationSettings?.tebar.apiKeyConfigured}">Tebar {{integrationSettings?.tebar.apiKeyConfigured?'Siap':'Belum siap'}}</span><span :class="{ready:integrationSettings?.apify.apiTokenConfigured}">Apify {{integrationSettings?.apify.apiTokenConfigured?'Siap':'Belum siap'}}</span><RouterLink to="/settings">Buka Synchronize</RouterLink></div></aside><article :class="{disabled:!form.instagram.enabled}"><header><label class="source-toggle"><input v-model="form.instagram.enabled" type="checkbox" aria-label="Aktifkan Instagram"/><span></span><b>{{form.instagram.enabled?'Aktif':'Nonaktif'}}</b></label><div><h3>Instagram Hashtag Scraper</h3><code>apify/instagram-hashtag-scraper</code></div></header><div class="source-fields"><div class="field"><b>Hashtag Instagram</b><div class="tag-entry"><input v-model="termDraft.instagram" aria-label="Hashtag Instagram" :disabled="!form.instagram.enabled" @keydown.enter.prevent="addTerm(form.instagram.hashtags,'instagram')"/><button type="button" aria-label="Tambah hashtag Instagram" :disabled="!form.instagram.enabled" @click="addTerm(form.instagram.hashtags,'instagram')">Tambah</button></div><div class="chips"><span v-for="term in form.instagram.hashtags" :key="term">#{{term}} <button type="button" @click="removeTerm(form.instagram.hashtags,term)">×</button></span></div></div><label>Jenis Konten<span class="select-control"><select v-model="form.instagram.contentType" :disabled="!form.instagram.enabled"><option value="posts">Posting</option><option value="reels">Reels</option></select></span></label><label>Maks. hasil per hashtag<input v-model.number="form.instagram.limit" type="number" min="1" max="1000" :disabled="!form.instagram.enabled"/></label></div></article>
          <article :class="{disabled:!form.tiktok.enabled}"><header><label class="source-toggle"><input v-model="form.tiktok.enabled" type="checkbox" aria-label="Aktifkan TikTok"/><span></span><b>{{form.tiktok.enabled?'Aktif':'Nonaktif'}}</b></label><div><h3>TikTok Hashtag Scraper</h3><code>clockworks/tiktok-hashtag-scraper</code></div></header><div class="source-fields"><div class="field"><b>Hashtag TikTok</b><div class="tag-entry"><input v-model="termDraft.tiktok" :disabled="!form.tiktok.enabled" @keydown.enter.prevent="addTerm(form.tiktok.hashtags,'tiktok')"/><button type="button" :disabled="!form.tiktok.enabled" @click="addTerm(form.tiktok.hashtags,'tiktok')">Tambah</button></div><div class="chips"><span v-for="term in form.tiktok.hashtags" :key="term">#{{term}}</span></div></div><label>Total Video yang Diambil<input v-model.number="form.tiktok.limit" type="number" min="1" max="800" :disabled="!form.tiktok.enabled"/><small>Jumlah dibagi ke seluruh hashtag.</small></label><div class="checks"><label><input v-model="form.tiktok.covers" type="checkbox" :disabled="!form.tiktok.enabled"/> Unduh thumbnail</label><label><input v-model="form.tiktok.subtitles" type="checkbox" :disabled="!form.tiktok.enabled"/> Unduh subtitle</label><label><input v-model="form.tiktok.slideshows" type="checkbox" :disabled="!form.tiktok.enabled"/> Unduh slideshow</label></div></div></article>
          <article :class="{disabled:!form.threads.enabled}"><header><label class="source-toggle"><input v-model="form.threads.enabled" type="checkbox" aria-label="Aktifkan Threads"/><span></span><b>{{form.threads.enabled?'Aktif':'Nonaktif'}}</b></label><div><h3>Threads Keyword Search</h3><code>watcher.data/search-threads-by-keywords</code></div></header><div class="source-fields"><div class="field"><b>Keyword / Frasa Threads</b><div class="tag-entry"><input v-model="termDraft.threads" :disabled="!form.threads.enabled" @keydown.enter.prevent="addTerm(form.threads.keywords,'threads')"/><button type="button" :disabled="!form.threads.enabled" @click="addTerm(form.threads.keywords,'threads')">Tambah</button></div><div class="chips"><span v-for="term in form.threads.keywords" :key="term">{{term}}</span></div></div><label>Maks. item per keyword<input v-model.number="form.threads.limit" type="number" min="1" max="2000" :disabled="!form.threads.enabled"/></label><label>Urutan<select v-model="form.threads.sort" :disabled="!form.threads.enabled"><option value="RECENT">Terbaru</option><option value="RELEVANT">Relevan</option></select></label></div></article></section>
        <section v-else class="confirm-grid"><div class="schedule-card"><h3>Jadwal Monitoring</h3><label>Format Konten Otomatis<select v-model="form.imageMode"><option value="single">Single Post</option><option value="carousel">Carousel</option></select></label><label v-if="form.imageMode==='carousel'">Jumlah gambar<select v-model.number="form.imageCount"><option v-for="count in [2,3,4,5]" :key="count" :value="count">{{count}}</option></select></label><label>Frekuensi<select v-model.number="form.frequencyMinutes"><option :value="15">Setiap 15 menit</option><option :value="30">Setiap 30 menit</option><option :value="60">Setiap 1 jam</option><option :value="180">Setiap 3 jam</option><option :value="360">Setiap 6 jam</option><option :value="720">Setiap 12 jam</option><option :value="1440">Setiap 24 jam</option></select></label><fieldset><legend>Hari Aktif</legend><label v-for="d in days" :key="d.v"><input v-model="form.activeDays" type="checkbox" :value="d.v"/>{{d.l}}</label></fieldset><div class="time-row"><label>Jam Mulai<input v-model="form.startTime" type="time"/></label><label>Jam Selesai<input v-model="form.endTime" type="time"/></label></div><label>Zona Waktu<select v-model="form.timezone"><option>Asia/Jakarta</option><option>Asia/Makassar</option><option>Asia/Jayapura</option></select></label></div><aside class="review"><h3>Ringkasan Agent</h3><dl><dt>Nama Agent</dt><dd>{{form.name}}</dd><dt>Produk</dt><dd>{{selectedProducts.map(p=>p.name).join(', ')}}</dd><dt>Sumber Aktif</dt><dd>{{[form.instagram.enabled?'Instagram':'',form.tiktok.enabled?'TikTok':'',form.threads.enabled?'Threads':''].filter(Boolean).join(', ')}}</dd><dt>Jadwal</dt><dd>{{form.frequencyMinutes}} menit, {{form.startTime}}–{{form.endTime}}</dd><dt>Rentang Data</dt><dd>Posting {{form.frequencyMinutes}} menit terakhir</dd><dt>Analisis AI</dt><dd>Brand Profile + Tujuan Monitoring</dd><dt>Status</dt><dd>{{form.status==='ACTIVE'?'Aktif':'Dijeda'}}</dd></dl><p>ⓘ Menggunakan API Token Apify dan LLM dari menu Synchronize.</p></aside></section>
      </main><footer><button type="button" class="cancel" @click="modal=false">Batal</button><button v-if="step>1" type="button" class="back" @click="step--">← Kembali</button><button v-if="step<4" type="button" class="next" @click="next">Lanjut</button><button v-else type="submit" class="next">＋ {{editingId?'Simpan Perubahan':'Buat Agent'}}</button></footer></form></div>
</template>

<style scoped>
.news-page {
  --accent: linear-gradient(110deg, #64cbd1, #19a4b6);
  color: #192537;
}
.news-header { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.news-page .news-header h1 { margin: 0; font-size: clamp(1.5rem, 1.25rem + .5vw, 1.875rem); font-weight: 800; letter-spacing: .01em; }
.news-header p { margin: 8px 0 0; color: #54677d; font-size: 1rem; }
.create-btn {
  display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 12px;
  min-height: 44px; padding: 0 16px; border: 0; border-radius: 15px;
  background: var(--accent); color: white; font-size: 14px; font-weight: 700; cursor: pointer;
}
.create-btn span { font-size: 24px; font-weight: 400; }
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 21px; margin: 20px 0 22px; }
.summary-grid article {
  position: relative; isolation: isolate; overflow: hidden; display: grid; align-content: center; gap: 14px;
  min-height: 78px; padding: 15px 21px;
  border: 1px solid #d5edf0; border-radius: 19px; background: white;
}
.summary-grid article::before, .summary-grid article::after {
  position: absolute; z-index: -1; right: -24px; bottom: 41px; width: 136px; height: 26px;
  border-radius: 85% 15% 65% 30%; background: #eaf8fa; transform: rotate(-28deg); content: "";
}
.summary-grid article::after { right: 14px; bottom: 12px; width: 90px; height: 27px; transform: rotate(-31deg); }
.summary-grid article:first-child { border-color: transparent; background: var(--accent); }
.summary-grid article:first-child::before, .summary-grid article:first-child::after { background: #ffffff35; }
.summary-grid span { color: #667b92; font-size: 13px; }
.summary-grid strong { color: #111a2b; font-size: 18px; }
.summary-grid article:first-child :is(span, strong) { color: white; }
.news-panel {
  padding: 28px 21px; border: 1px solid #d3eef0;
  border-radius: 20px; background: #fff; box-shadow: 0 15px 40px #369fac0e;
}
.filters {
  display: grid; grid-template-columns: minmax(0, 1fr) 15% 16% 14.6%;
  gap: 21px; margin-bottom: 21px;
}
.news-search {
  display: flex; align-items: center; gap: 16px; min-width: 0; padding: 0 19px;
  border: 1px solid #e0e4ea; border-radius: 15px;
}
.filters .news-search { margin-right: 6px; }
.news-search:focus-within { outline: 2px solid #118c9d; outline-offset: 2px; }
.news-search span { position: relative; flex: none; width: 22px; height: 22px; border: 2px solid #111c2e; border-radius: 50%; }
.news-search span::after { position: absolute; right: -4px; bottom: -2px; width: 7px; height: 2px; background: #111c2e; transform: rotate(45deg); content: ""; }
.news-search input { min-height: 42px; padding: 0; border: 0; outline: none; color: #192537; font-weight: 400; font-size: 1rem; }
.news-search input::placeholder { color: #6c8098; }
.filters select, .news-pagination select {
  appearance: none; border-color: #e0e4ea; color: #28394c;
  background: white no-repeat right 16px center / 12px 8px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='%2354677d' stroke-width='1.5'/%3E%3C/svg%3E");
}
.filters select { min-height: 44px; padding: 0 32px 0 17px; border-radius: 15px; font-size: 13px; text-overflow: ellipsis; }
.table-scroll { margin-bottom: 21px; padding-bottom: 21px; border-radius: 17px 17px 0 0; }
.table-scroll::-webkit-scrollbar { height: 10px; }
.table-scroll::-webkit-scrollbar-track { border-radius: 999px; background: #eff3f7; }
.table-scroll::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--accent); }
.news-panel table { width: 100%; min-width: 1040px; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
.news-panel th { height: 44px; border: 0; background: #eafcfd; color: #101b2b; font-size: 14px; text-transform: none; letter-spacing: 0; }
.news-panel :is(th, td) { padding-inline: 14px; }
.news-panel :is(th, td):first-child { padding-left: 12px; }
.news-panel th:nth-child(1) { border-radius: 17px 0 0 17px; width: 16%; }
.news-panel th:nth-child(2) { width: 13%; }
.news-panel th:nth-child(3) { width: 10%; }
.news-panel th:nth-child(4) { width: 15%; }
.news-panel th:nth-child(5) { width: 9%; }
.news-panel th:nth-child(8) { width: 164px; border-radius: 0 17px 17px 0; }
.news-panel td { height: 68px; border-color: #e8ebed; color: #344457; font-size: 13px; }
.news-panel td b { display: block; }
.news-panel td small {
  display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  color: #667b92; font-size: 11px; line-height: 1.2;
}
.news-tags { display: flex; flex-wrap: wrap; gap: 6px 10px; }
.news-panel :is(.pill, .source-dot, .status) { display: inline-block; padding: 5px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; }
.pill { color: #087d89; background: #eafcfd; }
.source-dot { margin: 2px 3px 2px 0; color: #9a5100; background: #fff5e9; }
.status.active { color: #087f46; background: #eafbf1; }
.status.paused { color: #a02735; background: #ffe8ec; }
.empty { padding: 45px 10px; text-align: center; color: #54677d; }
.news-pagination, .news-pagination label, .news-pagination div { display: flex; align-items: center; gap: 14px; }
.news-pagination { flex-wrap: wrap; justify-content: space-between; }
.news-pagination label { color: #54677d; font-size: 13px; font-weight: 400; }
.news-pagination select { width: 75px; height: 43px; padding: 0 30px 0 12px; border-color: #cfd9e4; color: #111a2b; }
.news-pagination div { gap: 21px; }
.news-pagination button {
  display: flex; align-items: center; gap: 14px; min-height: 37px; padding: 0 21px;
  border: 0; border-radius: 999px; color: #087d89; background: #eafcfd; font-size: 13px; cursor: pointer;
}
.news-pagination button:disabled { cursor: default; }
.news-pagination button:first-child:disabled { color: #697e95; background: #f6f8fa; }
.news-pagination button span { font-size: 23px; line-height: 1; }
@media (max-width: 1120px) {
  .filters { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .filters .news-search { grid-column: 1 / -1; margin-right: 0; }
}
@media (max-width: 760px) {
  .news-header { align-items: flex-start; flex-direction: column; }
  .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .news-panel { padding: 14px; }
  .filters { grid-template-columns: 1fr; }
}

.actions{display:flex;gap:5px}.actions button{width:34px;height:34px;color:#00a8bf;border:1px solid #c7eaf0;border-radius:9px;background:#effbfd;cursor:pointer}.actions .danger{color:#d92d3c;background:#fff0f1}
.next{padding:14px 22px;color:white;border:0;border-radius:15px;background:linear-gradient(135deg,#05b4ca,#06c9d8);box-shadow:0 10px 24px #00abc63b;font-weight:900;cursor:pointer}
.news-toast{position:fixed;z-index:400;top:20px;right:20px;max-width:430px;padding:15px 20px;color:white;border-radius:13px;box-shadow:0 16px 40px #1236}.news-toast.success{background:#079477}.news-toast.error{background:#c62e3c}.modal-backdrop{position:fixed;z-index:300;inset:0;display:grid;padding:28px;place-items:center;background:#102b4775;backdrop-filter:blur(7px)}.wizard{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;width:min(1180px,100%);max-height:94dvh;overflow:hidden;border:1px solid #d7edf1;border-radius:26px;background:white;box-shadow:0 30px 80px #06192d66}.wizard>header{display:grid;grid-template-columns:64px 1fr auto;gap:18px;align-items:center;padding:24px 30px;background:linear-gradient(125deg,#fff 48%,#e3fafd)}.wizard>header h2{margin:0;font-size:clamp(1.65rem,3vw,2.15rem)}.wizard>header p{margin:5px 0 0;color:#536b7a}.wizard>header>button{display:grid;width:44px;height:44px;place-items:center;border:0;border-radius:50%;background:transparent;font-size:2rem;cursor:pointer}.wizard>header>button:hover{background:#ffffffa8}.bot{display:grid;width:60px;height:60px;place-items:center;color:#00b3ca;border-radius:18px;background:#dff9fc;font-size:1.9rem}.steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:0;padding:28px 34px 24px;border-bottom:1px solid #e0eef1;list-style:none}.steps li{position:relative;z-index:0;display:flex;gap:11px;align-items:center;min-width:0;color:#718593;font-weight:850}.steps li::after{position:absolute;z-index:-1;top:20px;left:44px;right:0;height:3px;background:#dce8ec;content:""}.steps li.done::after{background:#08b8cd}.steps li:last-child::after{display:none}.steps b{position:relative;z-index:1;display:grid;flex:0 0 42px;width:42px;height:42px;place-items:center;border:4px solid white;border-radius:50%;background:#e9f0f3;box-shadow:0 0 0 1px #e2ecef;color:#617988}.steps span{position:relative;z-index:1;overflow:hidden;padding-right:12px;background:white;text-overflow:ellipsis;white-space:nowrap}.steps .active{color:#071a30}.steps .active b,.steps .done b{color:white;background:#05bad0;box-shadow:0 0 0 1px #05bad0}.wizard>main{overflow:auto;padding:34px 30px 40px}.step-pane{display:grid;gap:22px;max-width:800px;margin:auto}.step-pane textarea,.field input,.source-fields input,.source-fields select,.schedule-card input,.schedule-card select{border-color:#c9e3e9;border-radius:12px}.toggle-row{display:flex;align-items:center;gap:10px}.toggle-row,.source-list header label{position:relative}.toggle-row input,.source-list header input{position:absolute;inset:0;z-index:1;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}.toggle-row span,.source-list header label span{display:block;width:44px;height:24px;border-radius:999px;background:#c5d4da}.toggle-row input:checked+span,.source-list header input:checked+span{background:#04b9cf}.field{display:grid;gap:8px}.product-select{position:relative}.product-select>button{width:100%;padding:14px 16px;border:1px solid #c8e2e9;border-radius:12px;background:white;text-align:left}.product-options{position:absolute;z-index:4;top:100%;right:0;left:0;display:grid;max-height:260px;overflow:auto;margin-top:6px;padding:8px;border:1px solid #cde6ec;border-radius:12px;background:white;box-shadow:0 16px 35px #15374c24}.product-options label{display:flex;align-items:center;gap:10px;padding:8px}.product-options img{width:38px;height:38px;border-radius:8px;object-fit:cover}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips>span{padding:6px 10px;color:#087c8c;border-radius:999px;background:#ddf8fb;font-size:.78rem;font-weight:800}.chips button{border:0;background:transparent}.tag-entry{display:flex;gap:7px}.tag-entry button{padding:0 16px;border:1px solid #06b7cd;border-radius:10px;color:#008fa4;background:white}.source-list{display:grid;gap:14px}.source-list article{overflow:hidden;border:1px solid #cce7ed;border-radius:16px;background:#fbfeff}.source-list article>header{display:flex;gap:13px;align-items:center;padding:15px 18px;background:#effbfd}.source-list h3{margin:0}.source-list code{color:#446474}.source-list header label span{width:40px;height:22px}.source-fields{display:grid;grid-template-columns:2fr 1fr 1fr;gap:14px;padding:18px}.checks{display:grid;gap:5px}.checks label{display:flex}.checks input{width:auto}.confirm-grid{display:grid;grid-template-columns:1.25fr .75fr;gap:15px}.schedule-card,.review{padding:18px;border:1px solid #cce7ed;border-radius:16px}.schedule-card{display:grid;gap:13px}.schedule-card h3,.review h3{margin:0}.schedule-card fieldset{display:flex;flex-wrap:wrap;gap:7px;border:0;padding:0}.schedule-card fieldset label{display:flex}.schedule-card fieldset input{width:auto}.time-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.review{background:#effbfd}.review dl{display:grid;grid-template-columns:120px 1fr;gap:10px}.review dd{margin:0}.review p{padding:10px;border-radius:10px;background:#d9f7fb}.wizard>footer{display:flex;justify-content:flex-end;gap:12px;padding:20px 26px;border-top:1px solid #d8ebef;background:#fbfeff}.wizard>footer button{min-width:132px;padding:13px 20px;border-radius:13px;font-weight:900}.cancel,.back{color:#49616e;border:1px solid #b8dce3;background:white}@media(max-width:900px){.source-fields,.confirm-grid{grid-template-columns:1fr}.steps{padding-inline:20px}.steps li{justify-content:center}.steps span{display:none}.steps li::after{left:50%;right:-50%}}@media(max-width:600px){.modal-backdrop{padding:0}.wizard{height:100dvh;max-height:none;border-radius:0}.wizard>header{grid-template-columns:38px minmax(0,1fr) auto;gap:10px;padding:12px}.wizard>header p{font-size:.84rem}.bot{width:46px;height:46px;border-radius:14px}.steps{padding:16px 12px}.steps b{flex-basis:38px;width:38px;height:38px}.steps li::after{top:18px}.wizard>main{padding:24px 16px 32px}.wizard>footer{position:relative;display:grid;grid-template-columns:repeat(2,1fr);padding:14px 16px}.wizard>footer .next{grid-column:1/-1;grid-row:1}.wizard>footer button{min-width:0}.time-row{grid-template-columns:1fr}}
.product-select>button{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:68px;padding:11px 16px;cursor:pointer}.selection-preview{display:flex;min-width:0;align-items:center;gap:12px}.selection-preview>span:last-child{display:grid;min-width:0;text-align:left}.selection-preview strong{color:#10263d;font-size:.92rem}.selection-preview small{overflow:hidden;color:#718391;font-size:.75rem;font-weight:500;text-overflow:ellipsis;white-space:nowrap}.selection-avatars{display:flex;padding-left:7px}.selection-avatars img{width:34px;height:34px;margin-left:-7px;border:2px solid white;border-radius:10px;object-fit:cover;box-shadow:0 3px 10px #153b5222}.product-select>button>i{color:#138b9c;font-style:normal;font-size:1.25rem}.product-options{gap:4px;padding:9px}.product-options>p{margin:0;padding:7px 9px;color:#708491;font-size:.72rem;font-weight:800}.product-options label{display:grid;grid-template-columns:42px minmax(0,1fr) 28px;gap:11px;min-height:62px;padding:9px 11px;border:1px solid transparent;border-radius:11px;cursor:pointer}.product-options label:hover,.product-options label.selected{border-color:#bce8ee;background:#eafafd}.product-options label>input{position:absolute;width:1px;height:1px;opacity:0}.product-options label>span{display:grid;min-width:0}.product-options label strong{overflow:hidden;color:#10263d;text-overflow:ellipsis;white-space:nowrap}.product-options label small{color:#718491;font-size:.72rem}.product-options label>i{display:grid;width:24px;height:24px;place-items:center;color:white;border:1px solid #bed8df;border-radius:7px;background:white;font-style:normal;font-weight:900}.product-options label.selected>i{border-color:#08b7cc;background:#08b7cc}.source-fields>label,.schedule-card>label{display:grid;align-content:start;gap:8px;color:#183145;font-size:.82rem;font-weight:850}.source-fields select,.schedule-card select{width:100%;min-height:46px;padding:0 42px 0 14px;border:1px solid #c9e3e9;border-radius:12px;color:#10263d;background-color:white;background-image:linear-gradient(45deg,transparent 50%,#15899a 50%),linear-gradient(135deg,#15899a 50%,transparent 50%);background-position:calc(100% - 18px) 19px,calc(100% - 13px) 19px;background-repeat:no-repeat;background-size:5px 5px;appearance:none;font:inherit;font-weight:750;cursor:pointer}.source-fields select:focus,.schedule-card select:focus:focus,.product-select>button:focus-visible{outline:3px solid #08b8ce2e;border-color:#08b8ce}.source-list article.disabled .source-fields{opacity:.48}.source-list article.disabled{background:#f7fafb}.source-list article.disabled header{background:#f1f5f6}.source-toggle{display:flex;min-width:108px;align-items:center;gap:8px;cursor:pointer}.source-toggle span{position:relative;flex:0 0 42px}.source-toggle span::after,.toggle-row span::after{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:white;box-shadow:0 2px 6px #617b8866;content:"";transition:.2s}.source-toggle input:checked+span::after,.toggle-row input:checked+span::after{transform:translateX(18px)}.source-toggle b{color:#617783;font-size:.72rem}.source-toggle input:checked~b{color:#078a9c}.settings-source{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:14px 16px;border:1px solid #bee8ee;border-radius:15px;background:linear-gradient(120deg,#effcff,#f9feff)}.settings-source strong{color:#10263d}.settings-source p{margin:3px 0 0;color:#627987;font-size:.78rem}.integration-state{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}.integration-state span,.integration-state a{padding:6px 9px;color:#8c5c16;border-radius:999px;background:#fff0d2;font-size:.7rem;font-weight:850;text-decoration:none}.integration-state span.ready{color:#087b55;background:#dcf7e9}.integration-state a{color:#087f91;border:1px solid #bce3e9;background:white}.tag-entry button:disabled{opacity:.45;cursor:not-allowed}@media(max-width:700px){.settings-source{align-items:flex-start;flex-direction:column}.integration-state{justify-content:flex-start}.product-options label{grid-template-columns:38px minmax(0,1fr) 24px}}
.actions button[data-tooltip]{position:relative}.actions button[data-tooltip]::before,.actions button[data-tooltip]::after{position:absolute;z-index:20;left:50%;pointer-events:none;opacity:0;transition:opacity .16s ease,transform .16s ease}.actions button[data-tooltip]::before{bottom:calc(100% + 9px);padding:7px 10px;color:white;border-radius:8px;background:#102a3d;box-shadow:0 8px 20px #102a3d40;content:attr(data-tooltip);font-size:.7rem;font-weight:800;line-height:1;white-space:nowrap;transform:translate(-50%,5px)}.actions button[data-tooltip]::after{bottom:calc(100% + 4px);width:0;height:0;border:5px solid transparent;border-top-color:#102a3d;content:"";transform:translate(-50%,5px)}.actions button[data-tooltip]:hover::before,.actions button[data-tooltip]:hover::after,.actions button[data-tooltip]:focus-visible::before,.actions button[data-tooltip]:focus-visible::after{opacity:1;transform:translate(-50%,0)}
.content-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}.content-meta>span{color:#057f91;font-size:.72rem;font-weight:900}.recommendation{padding:5px 8px;border-radius:999px;font-size:.64rem;letter-spacing:.02em}.recommendation.recommended{color:#087b55;background:#dcf7e9}.recommendation.not-recommended{color:#a92d3a;background:#ffe3e7}.recommendation.pending{color:#8b620e;background:#fff0ca}.recommendation.failed{color:#a92d3a;background:#ffe3e7}.analysis-result{margin:12px 0;padding:11px;border:1px solid #cce8ed;border-radius:11px;background:#f2fbfd}.analysis-result b{display:flex;justify-content:space-between;color:#123149;font-size:.75rem}.analysis-result p{display:block;margin:5px 0 0;color:#526d7d;font-size:.76rem;-webkit-line-clamp:unset}
.grouped-panel{display:grid;gap:16px}.agent-group{overflow:hidden;border:1px solid #cde7ed;border-radius:17px;background:#fff}.agent-group>header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:15px 18px;background:linear-gradient(105deg,#e9fafe,#f8fdff)}.agent-group>header h3{margin:0;color:#10263d}.agent-group>header p{margin:3px 0 0;color:#647b89;font-size:.78rem}.agent-group>header>span{padding:6px 10px;color:#087f91;border-radius:999px;background:white;font-size:.72rem;font-weight:850}.execution-block{margin:14px;border:1px solid #d9eaee;border-radius:13px;background:#fbfeff}.execution-heading{display:flex;align-items:center;justify-content:space-between;padding:12px 14px}.execution-heading div{display:grid;gap:2px}.execution-heading small{color:#718491}.source-run-table{min-width:900px}.source-run-table code{color:#176174;font-size:.74rem}.no-result-note{margin:0 14px 12px;padding:10px 12px;color:#77540e;border-radius:9px;background:#fff3d3;font-size:.78rem;font-weight:750}.group-empty{margin:0;padding:30px}.agent-group .content-grid{padding:14px}@media(max-width:700px){.agent-group>header{align-items:flex-start;flex-direction:column}.execution-block{margin:9px}}
</style>
