<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { api } from '../lib/api'
import { auth } from '../lib/auth'
import { listAccounts, platformName, type TebarAccount } from '../lib/accounts'
import type { AgentNews } from '../types'
import './dashboard.css'

interface Content {
  id: string
  title: string
  productName: string
  image: string
  status: string
  createdAt: string
  publication?: { postId?: string; status?: string; scheduledAt: string | null; accounts?: string[] }
}

const timeZone = 'Asia/Jakarta'
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
const monthFormat = new Intl.DateTimeFormat('id-ID', { timeZone, month: 'long', year: 'numeric' })
const monthName = new Intl.DateTimeFormat('id-ID', { timeZone, month: 'long' })
const shortDate = new Intl.DateTimeFormat('id-ID', { timeZone, day: 'numeric', month: 'short' })
const shortTime = new Intl.DateTimeFormat('id-ID', { timeZone, hour: '2-digit', minute: '2-digit' })
const numbers = new Intl.NumberFormat('id-ID')
const dayKey = (value: string | Date) => dayFormat.format(new Date(value))
const dateLabel = (value: string) => `${shortDate.format(new Date(value))}, ${shortTime.format(new Date(value))}`
const today = dayKey(new Date())
const currentYear = Number(today.slice(0, 4))
const monthOptions = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1).padStart(2, '0'),
  label: monthName.format(Date.UTC(currentYear, index, 1)),
}))
const month = ref(today.slice(0, 7))
const period = ref('month')
const daysShown = ref(7)
const detailDialog = ref<HTMLDialogElement | null>(null)
const detail = ref<'activity' | 'channels'>('activity')
const activityDate = ref('')

function openDetail(section: typeof detail.value, event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('select')) return
  const card = event.currentTarget as HTMLElement
  card.querySelector<HTMLButtonElement>('h2 button')?.focus()
  activityDate.value = ''
  detail.value = section
  detailDialog.value?.showModal()
}

function openActivityDay(key: string) {
  detail.value = 'activity'
  activityDate.value = key
  detailDialog.value?.showModal()
}
const selectedDay = ref(today)
const items = ref<Content[]>([])
const agents = ref<AgentNews[]>([])
const accounts = ref<TebarAccount[]>([])
const stats = ref<Record<string, { status: string; count: number | null }>>({})
const contentReady = ref(false)
const agentReady = ref(false)
const busy = ref(false)
const issues = ref<string[]>([])
const canContent = auth.canAccess('content')
const canAgent = auth.canAccess('agent-news')
let request: AbortController | undefined

const status = (item: Content) => stats.value[item.id]?.status ?? item.publication?.status ?? item.status
const labels: Record<string, string> = {
  published: 'Diposting', partial: 'Terbit sebagian', scheduled: 'Dijadwalkan',
  publishing: 'Sedang terbit', failed: 'Gagal terbit', canceled: 'Dibatalkan',
  DRAFT: 'Draft', draft: 'Draft Tebar', REVIEW: 'Menunggu Review', REJECTED: 'Ditolak', APPROVED: 'Disetujui',
}
const isPublished = (item: Content) => ['published', 'partial'].includes(status(item))
const scheduled = (item: Content) => status(item) === 'scheduled'

async function load() {
  const active = new AbortController()
  request = active
  const options = { signal: active.signal, cache: 'no-store' } as const
  busy.value = true
  issues.value = []
  const recordIssue = (message: string) => { if (!active.signal.aborted) issues.value.push(message) }
  await Promise.all([
    canAgent && api<{ agents: AgentNews[] }>('/agent-news', options)
      .then((result) => { agents.value = result.agents; agentReady.value = true })
      .catch(() => recordIssue('Agent News gagal dimuat.')),
    canContent && (auth.canAccess('accounts') || auth.canAccess('products')) && listAccounts()
      .then((result) => { accounts.value = result })
      .catch(() => recordIssue('Akun Tebar gagal dimuat.')),
    canContent && api<{ items: Content[] }>('/content', options).then(async (result) => {
      items.value = result.items
      contentReady.value = true
      const posts = result.items.filter((item) => item.publication?.postId)
      const snapshot: typeof stats.value = {}
      // ponytail: reuse Tebar's per-post read in batches until a bulk dashboard endpoint exists.
      let incomplete = false
      for (let index = 0; index < posts.length && !active.signal.aborted; index += 5) {
        const batch = await Promise.allSettled(posts.slice(index, index + 5).map(async (item) => {
          const data = await api<{ status: string; count: number | null }>(`/content/${item.id}/comments?count=1`, options)
          return [item.id, data] as const
        }))
        for (const result of batch) {
          if (result.status === 'fulfilled') snapshot[result.value[0]] = result.value[1]
          else incomplete = true
        }
      }
      if (active.signal.aborted) return
      stats.value = snapshot
      if (incomplete) recordIssue('Sebagian status Tebar memakai data tersimpan. Peringkat memakai komentar yang berhasil dimuat.')
    }).catch(() => recordIssue('Konten gagal dimuat.')),
  ])
  if (!active.signal.aborted) busy.value = false
}

onMounted(load)
onUnmounted(() => request?.abort())

const utcDate = (key: string) => new Date(`${key}T00:00:00Z`)
function setMonth(value: string) {
  month.value = value
  selectedDay.value = value === today.slice(0, 7) ? today : `${value}-01`
}
function shiftDay(key: string, amount: number) {
  const date = utcDate(key)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}
function moveMonth(amount: number) {
  const date = utcDate(`${month.value}-01`)
  date.setUTCMonth(date.getUTCMonth() + amount)
  setMonth(date.toISOString().slice(0, 7))
}

const selectedMonth = computed({
  get: () => period.value === 'all' ? 'all' : month.value.slice(5),
  set: (value: string) => {
    period.value = value === 'all' ? 'all' : 'month'
    if (value !== 'all') setMonth(`${selectedYear.value}-${value}`)
  },
})
const selectedYear = computed({
  get: () => month.value.slice(0, 4),
  set: (value: string) => setMonth(`${value}-${month.value.slice(5)}`),
})
const years = computed(() => [...new Set([
  ...Array.from({ length: 11 }, (_, index) => currentYear - 5 + index),
  ...items.value.map(item => Number(dayKey(item.createdAt).slice(0, 4))),
  Number(selectedYear.value),
])].sort((a, b) => b - a))

const monthLabel = computed(() => monthFormat.format(utcDate(`${month.value}-01`)))
const filtered = computed(() => items.value.filter(item => period.value === 'all' || dayKey(item.createdAt).startsWith(month.value)))
const latest = computed(() => [...filtered.value].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4))
const ranked = computed(() => filtered.value
  .filter(item => isPublished(item) && stats.value[item.id]?.count != null)
  .sort((a, b) => stats.value[b.id]!.count! - stats.value[a.id]!.count!).slice(0, 3))
const metrics = computed(() => [
  { label: 'Total Konten', count: filtered.value.length },
  { label: 'Dipublikasikan', count: filtered.value.filter(isPublished).length },
  { label: 'Terjadwal', count: filtered.value.filter(scheduled).length },
  { label: 'Draft', count: filtered.value.filter(item => item.status === 'DRAFT').length },
  { label: 'Ditolak', count: filtered.value.filter(item => item.status === 'REJECTED').length },
])

const chart = computed(() => {
  const end = period.value === 'all' || month.value === today.slice(0, 7) ? today : shiftDay(nextMonth.value, -1)
  const byDay = new Map<string, Content[]>()
  for (const item of filtered.value) {
    const key = dayKey(item.createdAt)
    if (!byDay.has(key)) byDay.set(key, [])
    byDay.get(key)!.push(item)
  }
  return Array.from({ length: daysShown.value }, (_, index) => {
    const key = shiftDay(end, index - daysShown.value + 1)
    const entries = byDay.get(key) ?? []
    return { key, count: entries.length, entries }
  })
})
const activityDay = computed(() => chart.value.find(day => day.key === activityDate.value))
const chartStep = computed(() => Math.max(1, Math.ceil(Math.max(...chart.value.map(day => day.count)) / 5)))
const chartTicks = computed(() => Array.from({ length: 6 }, (_, index) => (5 - index) * chartStep.value))
const nextMonth = computed(() => {
  const date = utcDate(`${month.value}-01`)
  date.setUTCMonth(date.getUTCMonth() + 1)
  return date.toISOString().slice(0, 10)
})
const calendar = computed(() => {
  const first = `${month.value}-01`
  const offset = (utcDate(first).getUTCDay() + 6) % 7
  const weeks = Math.ceil((offset + Number(shiftDay(nextMonth.value, -1).slice(-2))) / 7)
  return Array.from({ length: weeks * 7 }, (_, index) => shiftDay(first, index - offset))
})
const schedule = computed(() => {
  const byDay: Record<string, Content[]> = {}
  for (const item of items.value) {
    const date = item.publication?.scheduledAt
    if (date && scheduled(item)) (byDay[dayKey(date)] ??= []).push(item)
  }
  for (const entries of Object.values(byDay)) entries.sort((a, b) =>
    Date.parse(a.publication!.scheduledAt!) - Date.parse(b.publication!.scheduledAt!))
  return byDay
})

const channelColors = ['#23aebe', '#b8f4f8', '#65dce5', '#0b778a', '#8dcbd1', '#40bccf']
const platforms = computed(() => new Map(accounts.value.map(account => [account.id, account.platform])))
const channels = computed(() => {
  const counts = new Map<string, number>()
  for (const item of filtered.value.filter(isPublished)) {
    for (const target of new Set(item.publication?.accounts ?? [])) {
      const platform = platforms.value.get(target) ?? 'Kanal belum terpetakan'
      counts.set(platform, (counts.get(platform) ?? 0) + 1)
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([platform, count], index) =>
    ({ platform, count, color: channelColors[index % channelColors.length]! }))
})
const channelTotal = computed(() => channels.value.reduce((total, channel) => total + channel.count, 0))
const donut = computed(() => {
  let end = 0
  const segments = channels.value.map(channel => {
    const start = end
    end += channel.count / channelTotal.value * 100
    return `${channel.color} ${start}% ${end}%`
  })
  return segments.length ? `conic-gradient(from 120deg, ${segments.join(',')})` : '#e7eff5'
})

const activeAgents = computed(() => agents.value.filter(agent => agent.status === 'ACTIVE'))
const nextAgent = computed(() => [...activeAgents.value].filter(agent => agent.nextRunAt)
  .sort((a, b) => Date.parse(a.nextRunAt!) - Date.parse(b.nextRunAt!))[0])
const featuredAgent = computed(() => nextAgent.value ?? activeAgents.value[0])
const agentProgress = computed(() => {
  const agent = featuredAgent.value
  if (!agent?.lastAttemptAt || !agent.nextRunAt) return 0
  const start = Date.parse(agent.lastAttemptAt)
  const duration = Date.parse(agent.nextRunAt) - start
  return duration > 0 ? Math.min(100, Math.max(0, (Date.now() - start) / duration * 100)) : 0
})
</script>

<template>
  <div class="dashboard">
    <header class="dash-header">
      <div>
        <h1>Dashboard</h1>
        <p>Pantau konten, jadwal publikasi, dan aktivitas Agent News</p>
      </div>
      <div class="dash-controls">
        <div v-if="canContent" class="dash-period" role="group" aria-label="Periode konten">
          <select v-model="selectedMonth" aria-label="Bulan">
            <option v-for="option in monthOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            <option value="all">Semua waktu</option>
          </select>
          <select v-model="selectedYear" aria-label="Tahun" :disabled="period === 'all'">
            <option v-for="year in years" :key="year" :value="String(year)">{{ year }}</option>
          </select>
        </div>
        <button v-if="canContent || canAgent" type="button" :disabled="busy" @click="load"><DashboardIcon name="refresh" />{{ busy ? 'Memuat…' : 'Perbarui' }}</button>
      </div>
    </header>

    <p v-if="issues.length" class="dash-notice" role="status">{{ issues.join(' ') }}</p>
    <p v-if="!canContent && !canAgent" class="dash-notice">Widget tersedia sesuai akses modul Anda.</p>

    <section v-if="canContent" class="dash-metrics" aria-label="Ringkasan konten">
      <article v-for="(metric, index) in metrics" :key="metric.label" class="dash-metric">
        <svg class="dash-metric-art" viewBox="0 0 188 144" preserveAspectRatio="none" aria-hidden="true">
          <defs v-if="index === 0">
            <linearGradient id="dash-metric-teal" x2="100%" y2="76%">
              <stop stop-color="#70cdd1" />
              <stop offset="1" stop-color="#19a9ba" />
            </linearGradient>
            <radialGradient id="dash-metric-shine" cx="75%" cy="0" r="17%">
              <stop stop-color="#fff" stop-opacity=".84" />
              <stop offset="1" stop-color="#fff" stop-opacity="0" />
            </radialGradient>
          </defs>
          <path class="dash-metric-face" :fill="index === 0 ? 'url(#dash-metric-teal)' : '#fff'" d="M17 1H133Q147 1 147 14v7q0 23 23 23h4q13 0 13 13v70q0 16-16 16H17Q1 143 1 127V17Q1 1 17 1Z" />
          <path v-if="index === 0" fill="url(#dash-metric-shine)" d="M17 1H133Q147 1 147 14v7q0 23 23 23h4q13 0 13 13v70q0 16-16 16H17Q1 143 1 127V17Q1 1 17 1Z" />
          <path class="dash-metric-swish" d="M185 52q2 0 2 4v16q-14 18-42 35l12 5q9 6-1 10l-18 4-27 10q-14 3-15-4-2-4 4-10l23-23q-19 4-27-8-4-6 6-9l13 1q25-11 70-31Z" />
        </svg>
        <span class="dash-metric-arrow" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 12 4m-6 0h6v6" /></svg>
        </span>
        <p>{{ metric.label }}</p>
        <strong>{{ contentReady ? numbers.format(metric.count) : '—' }}</strong>
        <small>{{ index === 0 ? 'Konten' : 'konten' }}</small>
      </article>
    </section>

    <div class="dash-grid" :class="{ 'dash-grid--limited': !canContent, 'dash-grid--content': !canAgent }">
      <section v-if="canContent" class="dash-card dash-performance dash-card--detail" @click="openDetail('activity', $event)">
        <header><h2><button type="button" aria-haspopup="dialog"><span aria-hidden="true"><DashboardIcon name="activity" /></span> Aktivitas Konten</button></h2>
          <select v-model.number="daysShown" aria-label="Rentang grafik"><option :value="7">7 hari</option><option :value="14">14 hari</option></select>
        </header>
        <p class="dash-caption">Konten dibuat per hari · WIB</p>
        <div v-if="contentReady && chart.some(day => day.count)" class="dash-chart">
          <div class="dash-chart-axis" aria-hidden="true"><span v-for="tick in chartTicks" :key="tick">{{ tick }}</span></div>
          <button v-for="day in chart" :key="day.key" type="button" class="dash-column"
            :title="`${shortDate.format(utcDate(day.key))} · ${day.count} konten`"
            :aria-label="`${day.key}, ${day.count} konten`" aria-haspopup="dialog"
            @click.stop="openActivityDay(day.key)">
            <span class="dash-column-track" aria-hidden="true">
              <span class="dash-bar" :style="{ '--height': day.count / chartTicks[0]! * 100 + '%' }"></span>
            </span>
            <small>{{ Number(day.key.slice(-2)) }}</small>
          </button>
        </div>
        <p v-else class="dash-empty">{{ busy && !contentReady ? 'Memuat aktivitas…' : contentReady ? 'Belum ada konten di rentang grafik.' : 'Aktivitas tidak tersedia.' }}</p>
      </section>

      <section v-if="canContent" class="dash-card dash-channels dash-card--detail" @click="openDetail('channels', $event)">
        <header><h2><button type="button" aria-haspopup="dialog"><span aria-hidden="true"><DashboardIcon name="channels" /></span> Ringkasan Omnichannel</button></h2></header>
        <p class="dash-caption">Target akun pada konten terbit, termasuk terbit sebagian</p>
        <div v-if="channels.length" class="dash-channel-body">
          <div class="dash-donut" :style="{ '--donut': donut }">
            <div><strong>{{ numbers.format(channelTotal) }}</strong><small>Target</small></div>
            <template v-if="channels.length === 2">
              <span v-for="channel in channels" :key="channel.platform" class="dash-donut-mark" aria-hidden="true">{{ Math.round(channel.count / channelTotal * 100) }}%</span>
            </template>
          </div>
          <ul class="dash-legend">
            <li v-for="channel in channels" :key="channel.platform">
              <i :style="{ background: channel.color }" aria-hidden="true"></i><span>{{ platformName(channel.platform) }}</span>
              <strong :class="{ 'dash-visually-hidden': channels.length === 2 }">{{ numbers.format(Math.round(channel.count / channelTotal * 100)) }}%</strong>
            </li>
          </ul>
        </div>
        <p v-else class="dash-empty">{{ busy ? 'Memuat kanal…' : contentReady ? 'Belum ada target publikasi tercatat.' : 'Data kanal tidak tersedia.' }}</p>
      </section>

      <section v-if="canContent" id="kalender-publikasi" class="dash-card dash-calendar">
        <header><h2><span aria-hidden="true"><DashboardIcon name="calendar" /></span> Kalender Publikasi</h2></header>
        <div class="dash-calendar-body">
          <div class="dash-month">
            <button type="button" aria-label="Bulan sebelumnya" @click="moveMonth(-1)">‹</button>
            <strong aria-live="polite">{{ monthLabel }}</strong>
            <button type="button" aria-label="Bulan berikutnya" @click="moveMonth(1)">›</button>
          </div>
          <div class="dash-days">
            <span v-for="day in ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']" :key="day">{{ day }}</span>
            <button v-for="day in calendar" :key="day" type="button"
              :class="{ outside: !day.startsWith(month), today: day === today }"
              :aria-label="`${day}, ${schedule[day]?.length ?? 0} jadwal`"
              :aria-pressed="day === selectedDay" :aria-current="day === today ? 'date' : undefined"
              @click="selectedDay = day">
              <span>{{ Number(day.slice(-2)) }}<i v-if="schedule[day]?.length" aria-hidden="true">{{ schedule[day]?.length }}</i></span>
            </button>
          </div>
        </div>
        <div class="dash-agenda-heading"><h3>Jadwal {{ shortDate.format(utcDate(selectedDay)) }}</h3><span v-if="schedule[selectedDay]?.length" class="dash-pill">{{ schedule[selectedDay]?.length }} Konten</span></div>
        <ul v-if="schedule[selectedDay]?.length" class="dash-agenda" aria-live="polite">
          <li v-for="item in schedule[selectedDay]" :key="item.id">
            <RouterLink :to="{ path: '/content', query: { detail: item.id } }">{{ item.title }}</RouterLink>
            <small v-if="item.publication?.scheduledAt">{{ shortTime.format(new Date(item.publication.scheduledAt)) }} WIB<span v-for="platform in new Set(item.publication.accounts?.map(id => platforms.get(id)).filter((name): name is string => Boolean(name)))" :key="platform"> · {{ platformName(platform) }}</span></small>
          </li>
        </ul>
        <p v-else class="dash-caption dash-no-agenda" aria-live="polite">{{ contentReady ? 'Tidak ada jadwal pada tanggal ini.' : 'Jadwal belum tersedia.' }}</p>
      </section>

      <section v-if="canAgent" class="dash-card dash-agent">
        <header><h2><span aria-hidden="true"><DashboardIcon name="agent" /></span> Status AI Agent</h2><span v-if="agentReady && agents.length" class="dash-pill" :class="{ enabled: activeAgents.length }">● {{ activeAgents.length }} LIVE</span></header>
        <template v-if="featuredAgent">
          <p class="dash-agent-label">Agent berjalan</p>
          <p class="dash-agent-name">{{ featuredAgent.name }} <span aria-hidden="true">✓</span></p>
          <div class="dash-agent-timeline">
            <div><span>Terakhir: <strong>{{ featuredAgent.lastAttemptAt ? shortTime.format(new Date(featuredAgent.lastAttemptAt)) : '—' }}</strong></span>
              <span>Berikutnya: <strong>{{ featuredAgent.nextRunAt ? shortTime.format(new Date(featuredAgent.nextRunAt)) : '—' }}</strong></span></div>
            <progress :value="agentProgress" max="100" aria-label="Waktu menuju eksekusi berikutnya"></progress>
            <div><span>{{ featuredAgent.lastAttemptAt ? shortDate.format(new Date(featuredAgent.lastAttemptAt)) : '—' }}</span>
              <span>{{ featuredAgent.nextRunAt ? shortDate.format(new Date(featuredAgent.nextRunAt)) : '—' }}</span></div>
          </div>
          <dl class="dash-agent-details">
            <div><dt><span aria-hidden="true">◷</span>Operasional</dt><dd :title="featuredAgent.timezone">{{ featuredAgent.startTime }} - {{ featuredAgent.endTime }}</dd></div>
            <div><dt><span aria-hidden="true">↻</span>Frekuensi</dt><dd>{{ featuredAgent.frequencyMinutes }} <small>menit</small></dd></div>
          </dl>
        </template>
        <p v-else class="dash-empty">{{ busy ? 'Memuat agent…' : !agentReady ? 'Data agent tidak tersedia.' : agents.length ? 'Tidak ada Agent News aktif.' : 'Belum ada Agent News.' }}</p>
        <RouterLink class="dash-outline" to="/agent-news">Kelola Agent News <span aria-hidden="true">→</span></RouterLink>
      </section>

      <section class="dash-card dash-actions">
        <header><h2><span aria-hidden="true"><DashboardIcon name="bolt" /></span> Aksi Cepat</h2></header>
        <div>
          <RouterLink v-if="canContent && auth.isAdmin.value" to="/content/new"><span aria-hidden="true"><DashboardIcon name="add" /></span>Content Idea Generator</RouterLink>
          <RouterLink v-if="canContent" to="/calendar"><span aria-hidden="true"><DashboardIcon name="calendar" /></span>Content Plan</RouterLink>
          <RouterLink v-if="canAgent" to="/agent-news"><span aria-hidden="true"><DashboardIcon name="sparkles" /></span>AI Content Intelligence</RouterLink>
          <RouterLink v-if="auth.canAccess('settings')" to="/settings"><span aria-hidden="true"><DashboardIcon name="settings" /></span>Synchronize</RouterLink>
          <RouterLink v-if="!canContent && !canAgent" to="/profile"><span aria-hidden="true"><DashboardIcon name="profile" /></span>Management Account</RouterLink>
        </div>
      </section>

      <section v-if="canContent" class="dash-card dash-latest">
        <header><h2><span aria-hidden="true"><DashboardIcon name="latest" /></span> Konten Terbaru</h2><RouterLink to="/content">Lihat Semua →</RouterLink></header>
        <ul v-if="latest.length" class="dash-list">
          <li v-for="item in latest" :key="item.id">
            <RouterLink :to="{ path: '/content', query: { detail: item.id } }">
              <img v-if="item.image" :src="item.image" alt="" loading="lazy"><span v-else class="dash-placeholder" aria-hidden="true">▤</span>
              <span class="dash-item-title"><strong>{{ item.title }}</strong><small>{{ item.productName }}</small></span>
              <span class="dash-item-meta"><span class="dash-pill" :data-status="status(item)">{{ labels[status(item)] ?? status(item) }}</span><small>{{ dateLabel(item.createdAt) }}</small></span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="dash-empty">{{ busy ? 'Memuat konten…' : contentReady ? 'Belum ada konten di periode ini.' : 'Konten tidak tersedia.' }}</p>
      </section>

      <section v-if="canContent" class="dash-card dash-ranking">
        <header><h2><span aria-hidden="true"><DashboardIcon name="ranking" /></span> Konten Teratas</h2></header>
        <p class="dash-caption">Berdasarkan komentar tersinkron</p>
        <ol v-if="ranked.length" class="dash-podium" :class="{ complete: ranked.length === 3 }">
          <li v-for="(item, index) in ranked" :key="item.id">
            <RouterLink :to="{ path: '/content', query: { detail: item.id } }">
              <span class="dash-item-title"><strong>{{ item.title }}</strong><small>{{ item.productName }}</small></span>
              <strong>{{ numbers.format(stats[item.id]?.count ?? 0) }}</strong>
              <span class="dash-rank">#{{ index + 1 }}</span>
            </RouterLink>
          </li>
        </ol>
        <p v-else class="dash-empty">{{ busy ? 'Memuat komentar…' : 'Belum ada data komentar untuk periode ini.' }}</p>
      </section>

    </div>
    <dialog v-if="canContent" ref="detailDialog" class="dash-dialog" aria-labelledby="dash-detail-title">
      <header>
        <h2 id="dash-detail-title">{{ detail === 'activity' ? 'Aktivitas Konten' : 'Ringkasan Omnichannel' }}</h2>
        <form method="dialog"><button autofocus>Tutup</button></form>
      </header>
      <template v-if="detail === 'activity' && activityDay">
        <p class="dash-caption">{{ shortDate.format(utcDate(activityDay.key)) }} {{ activityDay.key.slice(0, 4) }} · {{ numbers.format(activityDay.count) }} konten · WIB</p>
        <ul v-if="activityDay.count" class="dash-activity-list">
          <li v-for="item in activityDay.entries" :key="item.id">
            <RouterLink :to="{ path: '/content', query: { detail: item.id } }" @click="detailDialog?.close()">{{ item.title }}</RouterLink>
            <span class="dash-pill" :data-status="status(item)">{{ labels[status(item)] ?? status(item) }}</span>
            <small>{{ shortTime.format(new Date(item.createdAt)) }} WIB</small>
          </li>
        </ul>
        <p v-else>Tidak ada konten pada tanggal ini.</p>
      </template>
      <template v-else-if="detail === 'activity'">
        <p class="dash-caption">Konten dibuat per hari · {{ daysShown }} hari · WIB</p>
        <table v-if="contentReady">
          <thead><tr><th scope="col">Tanggal</th><th scope="col">Konten</th></tr></thead>
          <tbody><tr v-for="day in chart" :key="day.key">
            <td>{{ shortDate.format(utcDate(day.key)) }}</td><td>{{ numbers.format(day.count) }}</td>
          </tr></tbody>
        </table>
        <p v-else>{{ busy ? 'Memuat aktivitas…' : 'Aktivitas tidak tersedia.' }}</p>
      </template>
      <template v-else>
        <p class="dash-caption">Target akun pada konten terbit, termasuk terbit sebagian</p>
        <table v-if="channels.length">
          <thead><tr><th scope="col">Kanal</th><th scope="col">Target</th><th scope="col">Persentase</th></tr></thead>
          <tbody><tr v-for="channel in channels" :key="channel.platform">
            <td>{{ platformName(channel.platform) }}</td>
            <td>{{ numbers.format(channel.count) }}</td>
            <td>{{ numbers.format(Math.round(channel.count / channelTotal * 100)) }}%</td>
          </tr></tbody>
          <tfoot><tr><th scope="row">Total</th><td>{{ numbers.format(channelTotal) }}</td><td>100%</td></tr></tfoot>
        </table>
        <p v-else>{{ busy ? 'Memuat kanal…' : contentReady ? 'Belum ada target publikasi tercatat.' : 'Data kanal tidak tersedia.' }}</p>
      </template>
    </dialog>
  </div>
</template>
