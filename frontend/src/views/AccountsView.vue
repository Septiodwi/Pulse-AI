<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { listAccounts, platformLogo, platformName, type TebarAccount } from '../lib/accounts'

const accounts = ref<TebarAccount[]>([])
const loading = ref(true)
const search = ref('')
const status = ref('')
const sort = ref('newest')
const pageSize = ref(5)
const page = ref(1)
const selected = ref<TebarAccount>()
const dialog = ref<HTMLDialogElement>()
const filtered = computed(() => accounts.value
  .filter(account => (!status.value || account.status === status.value) &&
    (!search.value || account.username?.toLowerCase().includes(search.value.toLowerCase())))
  .sort((a, b) => sort.value === 'username'
    ? (a.username ?? '').localeCompare(b.username ?? '', 'id')
    : Date.parse(b.connected_at) - Date.parse(a.connected_at)))
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const visibleAccounts = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch([search, status, sort, pageSize], () => { page.value = 1 })
watch(pageCount, count => { page.value = Math.min(page.value, count) })

function showDetails(account: TebarAccount) {
  selected.value = account
  dialog.value?.showModal()
}
const error = ref('')
const statusLabels = { active: 'Aktif', expired: 'Kedaluwarsa', revoked: 'Dicabut' }
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    accounts.value = await listAccounts()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal memuat akun Tebar'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="accounts-page">
    <header>
      <h1>Social Media Account</h1>
      <p>Daftar akun yang terhubung ke Tebar</p>
    </header>
    <div class="accounts-panel" :aria-busy="loading">
      <p v-if="loading" class="empty-state" role="status">Memuat akun…</p>
      <div v-else-if="error" class="empty-state">
        <p role="alert">{{ error }}</p>
        <button type="button" @click="load">Coba lagi</button>
      </div>
      <p v-else-if="!accounts.length" class="empty-state">Belum ada akun terhubung.</p>
      <template v-else>
        <div class="accounts-toolbar">
          <div class="account-search">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="8" /><path d="m16.5 16.5 5 5" /></svg>
            <input v-model.trim="search" type="search" aria-label="Cari username" placeholder="Cari username ..." />
          </div>
          <select v-model="status" aria-label="Filter status">
            <option value="">Semua Status</option>
            <option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option>
          </select>
          <select v-model="sort" aria-label="Urutkan akun">
            <option value="newest">Urutkan: Terbaru</option>
            <option value="username">Urutkan: Username A–Z</option>
          </select>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Tabel akun">

          <table aria-label="Akun Tebar">
            <thead><tr><th scope="col">Platform</th><th scope="col">Username</th><th scope="col">Display Name</th><th scope="col">Terhubung (WIB)</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
            <tbody>
              <tr v-for="account in visibleAccounts" :key="account.id">
                <td><span class="platform">
                  <img v-if="platformLogo(account.platform)" :src="platformLogo(account.platform)" alt="" width="27" height="27" />
                  <strong>{{ platformName(account.platform) }}</strong>
                </span></td>
                <td>{{ account.username || '—' }}</td>
                <td>{{ account.display_name || '—' }}</td>
                <td><time :datetime="account.connected_at">{{ dateFormat.format(new Date(account.connected_at)) }}</time></td>
                <td><span class="status" :class="account.status">{{ statusLabels[account.status] }}</span></td>
                <td><button class="row-action" type="button" :aria-label="`Detail ${account.username || account.display_name || platformName(account.platform)}`" @click="showDetails(account)">•••</button></td>
              </tr>
              <tr v-if="!visibleAccounts.length"><td colspan="6" class="empty-state">Akun tidak ditemukan.</td></tr>
            </tbody>
          </table>
        </div>
        <footer class="accounts-footer">
          <label>Menampilkan:
            <select v-model.number="pageSize" aria-label="Jumlah per halaman">
              <option :value="5">5</option><option :value="10">10</option><option :value="25">25</option>
            </select>
            <span aria-live="polite">dari {{ filtered.length }} data</span>
          </label>
          <nav aria-label="Halaman akun">
            <button type="button" aria-label="Halaman sebelumnya" :disabled="page === 1" @click="page--"><span aria-hidden="true">‹</span> Sebelumnya</button>
            <button type="button" aria-label="Halaman berikutnya" :disabled="page === pageCount" @click="page++">Berikutnya <span aria-hidden="true">›</span></button>
          </nav>
        </footer>
      </template>
    </div>
    <dialog ref="dialog" class="account-dialog" aria-labelledby="account-dialog-title">
      <header><h2 id="account-dialog-title">Detail akun</h2><button type="button" aria-label="Tutup detail" @click="dialog?.close()">×</button></header>
      <dl v-if="selected">
        <dt>Platform</dt><dd>{{ platformName(selected.platform) }}</dd>
        <dt>Username</dt><dd>{{ selected.username || '—' }}</dd>
        <dt>Display Name</dt><dd>{{ selected.display_name || '—' }}</dd>
        <dt>Terhubung (WIB)</dt><dd>{{ dateFormat.format(new Date(selected.connected_at)) }}</dd>
        <dt>Status</dt><dd><span class="status" :class="selected.status">{{ statusLabels[selected.status] }}</span></dd>
      </dl>
    </dialog>
  </section>
</template>

<style scoped>
.accounts-page { --line: #dcecee; --aqua: #e9fbfc; --accent: #087e89; --gap: clamp(16px, 1.68vw, 27px); color: #142031; font-size: clamp(14px, 1vw, 16px); }
.accounts-page > header { margin-bottom: var(--gap); }
.accounts-page header h1 { margin: 0 0 7px; font-size: clamp(28px, 2.375vw, 38px); font-weight: 800; letter-spacing: -.012em; }
.accounts-page header p { margin: 0; color: #506278; font-size: clamp(14px, 1.1875vw, 19px); }
.accounts-panel { padding: clamp(14px, 1.7vw, 27px); padding-top: clamp(18px, 2.2vw, 35px); border: 1px solid #d3edef; border-radius: 20px; background: white; box-shadow: 0 8px 26px #7edce514; }
.accounts-toolbar { display: flex; align-items: center; gap: var(--gap); margin-bottom: var(--gap); }
.account-search { position: relative; flex: 1 1 auto; min-width: 0; margin-right: 8px; }
.account-search svg { position: absolute; top: 50%; left: 18px; transform: translateY(-50%); pointer-events: none; }
.accounts-page :is(button, input, select) { min-height: 40px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 11px; background: white; color: inherit; }
.accounts-toolbar :is(input, select) { min-height: clamp(44px, 3.875vw, 62px); border-color: #e0e3e7; }
.account-search input { padding-left: 56px; font-size: clamp(14px, 1.125vw, 18px); }
.account-search input::placeholder { color: #65788e; }
.accounts-toolbar select {
  width: auto;
  min-width: clamp(140px, 10.6875vw, 171px);
  padding-inline: 16px 33px;
  appearance: none;
  background: white url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' fill='none' stroke='%23506278' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") right 15px center / 16px no-repeat;
}
.accounts-toolbar select:last-child { width: clamp(165px, 12.125vw, 194px); }
.accounts-page button { font-weight: 700; cursor: pointer; }
.accounts-page button:hover:not(:disabled) { border-color: var(--accent); }
.accounts-page button:disabled { cursor: default; }
.table-wrap { overflow-x: auto; }
table { min-width: 770px; table-layout: fixed; }
th { height: clamp(51px, 4.75vw, 76px); border: 0; background: var(--aqua); color: #142031; font-size: clamp(14px, 1.125vw, 18px); text-transform: none; letter-spacing: 0; }
th:first-child { width: 20.8%; border-radius: 17px 0 0 17px; }
th:nth-child(2), th:nth-child(3), th:nth-child(4) { width: 18.8%; }
th:nth-child(5) { width: 12.7%; }
th:last-child { border-radius: 0 17px 17px 0; }
th, td { padding: 10px clamp(8px, 1vw, 16px); overflow-wrap: anywhere; }
:is(th, td):first-child { padding-left: clamp(14px, 2.5vw, 40px); }
td { height: clamp(64px, 6.125vw, 98px); border-color: #e3e7e9; color: #314156; }
.platform { display: flex; align-items: center; gap: clamp(8px, .8vw, 13px); }
.platform img { flex: none; object-fit: contain; }
.status { display: inline-block; padding: 8px 16px; border-radius: 999px; font-size: .94em; font-weight: 700; }
.active { color: #087d43; background: #ebfbf2; }
.expired { color: #805013; background: #fff1cf; }
.revoked { color: #a91f2c; background: #ffe7e9; }
.accounts-page .row-action { min-width: clamp(44px, 3.875vw, 62px); min-height: clamp(36px, 2.75vw, 44px); border-color: #ccebee; background: var(--aqua); letter-spacing: 1px; }
.accounts-footer, .accounts-footer label, .accounts-footer nav { display: flex; align-items: center; flex-wrap: wrap; gap: clamp(8px, 1.125vw, 18px); }
.accounts-footer { justify-content: space-between; padding: var(--gap) 0 8px; color: #506278; }
.accounts-footer label { color: inherit; font: inherit; }
.accounts-footer select { width: auto; min-width: 75px; }
.accounts-footer button { display: inline-flex; align-items: center; gap: 12px; min-height: 45px; padding-inline: 18px; border-color: transparent; border-radius: 999px; background: var(--aqua); color: var(--accent); }
.accounts-footer button:disabled { background: #f4f7f9; color: #5e7188; }
.accounts-footer button span { font-size: 21px; line-height: 1; }
.empty-state { padding: 40px 16px; color: #506278; text-align: center; }
.account-dialog { width: min(460px, calc(100% - 32px)); padding: 22px; border: 1px solid var(--line); border-radius: 18px; color: inherit; }
.account-dialog::backdrop { background: #14203162; }
.account-dialog header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.account-dialog h2 { margin: 0; }
.account-dialog dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px 18px; }
.account-dialog dt { color: #506278; }
.account-dialog dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 700px) {
  .accounts-toolbar { flex-wrap: wrap; }
  .account-search { flex-basis: 100%; margin-right: 0; }
  .accounts-toolbar select:last-child { max-width: 100%; }
}
</style>
