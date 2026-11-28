<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { accountName, listAccounts, type TebarAccount } from '../lib/accounts'
import { auth, userModuleLabels } from '../lib/auth'
import { api } from '../lib/api'
import type { User, UserModule, UserRole } from '../types'

const users = ref<User[]>([])
const search = ref('')
const error = ref('')
const loading = ref(true)
const busy = ref(false)
const selectedId = ref<string | null>(null)
const mode = ref<'detail' | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const modules = ref<UserModule[]>([])
const accountIds = ref<string[]>([])
const accountChoice = ref('')
const accounts = ref<TebarAccount[]>([])
const accountsLoading = ref(false)
const accountsError = ref('')
const formError = ref('')

async function openForm() {
  formError.value = ''
  dialog.value?.showModal()
  if (form.role === 'USER') await loadAccounts()
}

async function loadAccounts() {
  if (form.role !== 'USER' || accountsLoading.value) return
  accountsLoading.value = true
  accountsError.value = ''
  try {
    accounts.value = await listAccounts()
  } catch {
    accountsError.value = 'Daftar akun Tebar gagal dimuat.'
  } finally {
    accountsLoading.value = false
  }
}
const role = ref('')
const status = ref('')
const sort = ref('newest')
const page = ref(1)
const pageSize = ref(5)
const roleNames = { ADMIN: 'Admin', USER: 'User' }
const selected = computed(() => users.value.find(user => user.id === selectedId.value))
const activeCount = computed(() => users.value.filter(user => user.isActive).length)
const roleCount = computed(() => new Set(users.value.map(user => user.role)).size)
const filtered = computed(() => {
  const query = search.value.toLowerCase()
  return users.value.filter(user =>
    [user.name, user.email, roleNames[user.role]].some(value => value.toLowerCase().includes(query)) &&
    (!role.value || user.role === role.value) &&
    (!status.value || user.isActive === (status.value === 'active')),
  ).sort((a, b) => sort.value === 'name'
    ? a.name.localeCompare(b.name, 'id')
    : b.createdAt.localeCompare(a.createdAt))
})
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const offset = computed(() => (page.value - 1) * pageSize.value)
const visibleUsers = computed(() => filtered.value.slice(offset.value, offset.value + pageSize.value))
watch([search, role, status, sort, pageSize], () => { page.value = 1 })
watch(pageCount, count => { page.value = Math.min(page.value, count) })

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' })
function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase()
}

function show(user: User) {
  selectedId.value = user.id
  mode.value = 'detail'
}

function add() {
  reset()
  selectedId.value = null
  void openForm()
}

function close() {
  if (!busy.value) mode.value = null
}
const editingId = ref<string | null>(null)
const form = reactive({ name: '', email: '', phone: '', password: '', role: 'USER' as UserRole, isActive: true })

async function load() {
  error.value = ''
  try {
    const data = await api<{ users: User[] }>('/users')
    users.value = data.users
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal memuat pengguna'
  } finally {
    loading.value = false
  }
}

function reset() {
  editingId.value = null
  modules.value = []
  accountIds.value = []
  accountChoice.value = ''
  Object.assign(form, { name: '', email: '', phone: '', password: '', role: 'USER', isActive: true })
}

function edit(user: User) {
  editingId.value = user.id
  modules.value = [...(user.access?.modules ?? [])]
  accountIds.value = [...(user.access?.accountIds ?? [])]
  accountChoice.value = user.access ? (accountIds.value.length ? 'selected' : 'none') : ''
  Object.assign(form, { name: user.name, email: user.email, phone: user.phone ?? '', password: '', role: user.role, isActive: user.isActive })
  void openForm()
}

async function save() {
  if (busy.value) return
  formError.value = ''
  if (form.role === 'USER' && (!modules.value.length || !accountChoice.value || (accountChoice.value === 'selected' && !accountIds.value.length))) {
    formError.value = 'Pilih minimal satu modul dan tentukan akses akun.'
    return
  }
  busy.value = true
  try {
    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone || null,
      role: form.role,
      isActive: form.isActive,
      ...(form.role === 'USER' ? {
        access: { modules: modules.value, accountIds: accountChoice.value === 'selected' ? accountIds.value : [] },
      } : {}),
      ...(form.password ? { password: form.password } : {}),
    }
    const { user } = await api<{ user: User }>(editingId.value ? `/users/${editingId.value}` : '/users', {
      method: editingId.value ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    })
    users.value = editingId.value
      ? users.value.map(current => current.id === user.id ? user : current)
      : [...users.value, user]
    dialog.value?.close()
    reset()
    show(user)
  } catch (cause) {
    formError.value = cause instanceof Error ? cause.message : 'Gagal menyimpan pengguna'
  } finally {
    busy.value = false
  }
}

async function remove(user: User) {
  if (busy.value || !window.confirm(`Nonaktifkan ${user.name}?`)) return
  busy.value = true
  error.value = ''
  try {
    await api(`/users/${user.id}`, { method: 'DELETE' })
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal menonaktifkan pengguna'
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="master-users">
    <header class="users-heading">
      <div>
        <h1>Management User</h1>
        <p>Kelola pengguna, peran, dan akses sistem Pulse</p>
      </div>
      <button class="accent" type="button" :disabled="busy" @click="add"><DashboardIcon name="add" />Tambah Pengguna</button>
    </header>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="user-metrics">
      <article v-for="metric in [
        { label: 'Total Pengguna', count: users.length, unit: 'pengguna' },
        { label: 'Aktif', count: activeCount, unit: 'pengguna' },
        { label: 'Tidak Aktif', count: users.length - activeCount, unit: 'pengguna' },
        { label: 'Role / Peran', count: roleCount, unit: 'role' },
      ]" :key="metric.label">
        <span>{{ metric.label }}</span>
        <strong>{{ loading ? '–' : metric.count }} {{ metric.unit }}</strong>
        <svg viewBox="0 0 112 110" aria-hidden="true"><path d="M112 0v33Q91 57 69 72l12 6q14 11-2 15l-28 4-25 11q-17 5-17-4 0-5 7-11l24-25Q17 75 9 60q-4-9 8-12l15 1Q64 34 112 0Z" /></svg>
      </article>
    </div>
    <div class="users-layout" :class="{ 'has-panel': mode }">
      <section class="users-list" aria-label="Daftar pengguna">
        <div class="user-toolbar">
          <div class="user-search">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="8" /><path d="m16.5 16.5 5 5" /></svg>
            <input v-model.trim="search" type="search" aria-label="Cari pengguna" placeholder="Cari nama, email, atau role ..." />
          </div>
          <div class="user-filters">
            <select v-model="role" aria-label="Filter role">
              <option value="">Semua Role</option><option value="ADMIN">Admin</option><option value="USER">User</option>
            </select>
            <select v-model="status" aria-label="Filter status">
              <option value="">Semua Status</option><option value="active">Aktif</option><option value="inactive">Tidak Aktif</option>
            </select>
            <select v-model="sort" aria-label="Urutkan pengguna">
              <option value="newest">Urutkan: Terbaru</option><option value="name">Urutkan: Nama A–Z</option>
            </select>
          </div>
        </div>
        <div class="users-table" tabindex="0" role="region" aria-label="Tabel pengguna">
          <table>
            <thead><tr><th scope="col">No.</th><th scope="col">Pengguna</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
            <tbody>
              <tr v-for="(user, index) in visibleUsers" :key="user.id" :class="{ selected: mode && selectedId === user.id }">
                <td>{{ offset + index + 1 }}</td>
                <td><span class="identity"><span class="avatar" aria-hidden="true">{{ initials(user.name) }}</span><strong>{{ user.name }}</strong></span></td>
                <td>{{ user.email }}</td>
                <td><span class="pill" :class="{ admin: user.role === 'ADMIN' }">{{ roleNames[user.role] }}</span></td>
                <td><span class="pill" :class="user.isActive ? 'active' : 'inactive'">{{ user.isActive ? 'Aktif' : 'Nonaktif' }}</span></td>
                <td><button class="row-action" type="button" :disabled="busy" :aria-label="'Lihat detail ' + user.name" @click="show(user)">•••</button></td>
              </tr>
              <tr v-if="!visibleUsers.length">
                <td colspan="6" class="empty">{{ loading ? 'Memuat pengguna...' : error && !users.length ? 'Daftar pengguna tidak tersedia.' : 'Tidak ada pengguna.' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="users-footer">
          <label>Menampilkan:
            <select v-model.number="pageSize" aria-label="Jumlah per halaman">
              <option :value="5">5</option><option :value="10">10</option><option :value="25">25</option>
            </select>
            <span aria-live="polite">dari {{ filtered.length }} data</span>
          </label>
          <nav aria-label="Halaman pengguna">
            <button type="button" aria-label="Halaman sebelumnya" :disabled="page === 1" @click="page--"><span aria-hidden="true">‹</span> Sebelumnya</button>
            <button type="button" aria-label="Halaman berikutnya" :disabled="page === pageCount" @click="page++">Berikutnya <span aria-hidden="true">›</span></button>
          </nav>
        </footer>
      </section>

      <aside v-if="mode" class="user-panel" aria-labelledby="user-panel-title">
        <div class="user-panel-heading">
          <h2 id="user-panel-title">Detail Pengguna</h2>
          <button type="button" aria-label="Tutup panel" :disabled="busy" @click="close">×</button>
        </div>
        <template v-if="selected">
          <div class="identity user-profile">
            <span class="avatar" aria-hidden="true">{{ initials(selected.name) }}</span>
            <div><strong>{{ selected.name }}</strong><span>{{ selected.email }}</span><span class="pill" :class="{ admin: selected.role === 'ADMIN' }">{{ roleNames[selected.role] }}</span></div>
          </div>
          <dl>
            <dt>Status</dt><dd><span class="pill" :class="selected.isActive ? 'active' : 'inactive'">{{ selected.isActive ? 'Aktif' : 'Nonaktif' }}</span></dd>
            <template v-if="selected.phone"><dt>Telepon</dt><dd>{{ selected.phone }}</dd></template>
            <dt>Bergabung</dt><dd>{{ dateFormat.format(new Date(selected.createdAt)) }}</dd>
          </dl>
          <div class="user-panel-actions">
            <button v-if="selected.isActive && selected.id !== auth.user.value?.id" class="deactivate" type="button" :disabled="busy" @click="remove(selected)">Nonaktifkan</button>
            <button class="accent" type="button" :disabled="busy" @click="edit(selected)">Edit Pengguna</button>
          </div>
        </template>
      </aside>
    </div>
    <dialog ref="dialog" class="user-dialog" aria-labelledby="user-dialog-title" @cancel="busy && $event.preventDefault()">
      <header class="dialog-heading">
        <div>
          <span class="dialog-symbol" aria-hidden="true">{{ editingId ? '✎' : '+' }}</span>
          <h2 id="user-dialog-title">{{ editingId ? 'Edit Pengguna' : 'Tambah Pengguna' }}</h2>
        </div>
        <button type="button" aria-label="Tutup popup" :disabled="busy" @click="dialog?.close()">×</button>
      </header>
      <form @submit.prevent="save">
        <div class="dialog-body">
          <div class="dialog-fields">
          <label>Nama<input v-model.trim="form.name" required minlength="2" /></label>
          <label>Email<input v-model.trim="form.email" type="email" required /></label>
          <label>Telepon<input v-model.trim="form.phone" type="tel" /></label>
          <label>{{ editingId ? 'Password baru (opsional)' : 'Password' }}<input v-model="form.password" type="password" :required="!editingId" minlength="12" autocomplete="new-password" /></label>
          <label>Role<select v-model="form.role" @change="loadAccounts" :disabled="editingId === auth.user.value?.id"><option value="USER">User</option><option value="ADMIN">Admin</option></select></label>
          <label class="check"><input v-model="form.isActive" type="checkbox" :disabled="editingId === auth.user.value?.id" /> Aktif</label>
          </div>
          <div v-if="form.role === 'USER'" class="access-grid">
            <fieldset>
              <legend>Modul <span>*</span></legend>
              <label v-for="(label, key) in userModuleLabels" :key="key" class="check">
                <input v-model="modules" type="checkbox" :value="key" /> {{ label }}
              </label>
            </fieldset>
            <fieldset>
              <legend>Akses Social Media Account <span>*</span></legend>
              <label class="check"><input v-model="accountChoice" type="radio" value="none" name="account-access" required /> Tanpa akses akun</label>
              <label class="check"><input v-model="accountChoice" type="radio" value="selected" name="account-access" required /> Pilih akun</label>
              <div v-if="accountChoice === 'selected'" class="account-choices">
                <p v-if="accountsLoading" role="status">Memuat akun...</p>
                <p v-else-if="accountsError" role="alert">{{ accountsError }} <button type="button" @click="loadAccounts">Coba lagi</button></p>
                <p v-else-if="!accounts.length">Belum ada akun terhubung.</p>
                <label v-for="account in accounts" :key="account.id" class="check">
                  <input v-model="accountIds" type="checkbox" :value="account.id" /> {{ accountName(account) }}
                </label>
                <label v-for="id in accountIds.filter(id => !accounts.some(account => account.id === id))" :key="id" class="check">
                  <input v-model="accountIds" type="checkbox" :value="id" /> {{ id }}
                </label>
              </div>
            </fieldset>
          </div>
          <p v-if="formError" class="error" role="alert">{{ formError }}</p>
        </div>
        <footer class="dialog-actions">
          <button type="button" :disabled="busy" @click="dialog?.close()">Batal</button>
          <button class="accent" type="submit" :disabled="busy">{{ busy ? 'Menyimpan...' : 'Simpan' }}</button>
        </footer>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.master-users { --border: #dcecee; --cyan: #087e89; --aqua: #e9fbfc; --user-gap: clamp(16px, 1.68vw, 27px); color: #142031; font-size: clamp(14px, 1vw, 16px); }
.users-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: var(--user-gap); }
.master-users .users-heading h1 { margin: 0 0 7px; font-size: clamp(28px, 2.375vw, 38px); font-weight: 800; letter-spacing: -.012em; }
.users-heading p { margin: 0; color: #506278; font-size: clamp(14px, 1.1875vw, 19px); }
.users-layout { display: grid; gap: 20px; align-items: start; }
.users-list { min-width: 0; padding: clamp(14px, 1.7vw, 27px); padding-top: clamp(18px, 2.2vw, 35px); border: 1px solid #d3edef; border-radius: 20px; background: white; box-shadow: 0 8px 26px #7edce514; }
.user-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--user-gap); margin-bottom: var(--user-gap); }
.user-metrics article { position: relative; display: grid; align-content: center; gap: clamp(10px, 1.15vw, 18px); min-height: clamp(92px, 7.5vw, 120px); overflow: hidden; padding: 14px clamp(14px, 1.6vw, 26px); border: 1px solid #d4eced; border-radius: 17px; background: white; }
.user-metrics article > :is(span,strong) { position: relative; z-index: 1; }
.user-metrics article > span { color: #5e7188; }
.user-metrics article > svg { position: absolute; right: 0; bottom: 0; width: min(48%, 112px); height: 88%; fill: #e9f9fa; }
.user-metrics article:first-child { border-color: transparent; background: linear-gradient(115deg, #6ad0d5, #17a6b8); }
.user-metrics article:first-child svg { fill: #83dae1; opacity: .65; }
.user-metrics article:first-child > :is(span,strong) { color: white; text-shadow: 0 1px 3px #14596ba6; }
.user-metrics strong { font-size: clamp(17px, 1.5vw, 24px); line-height: 1.2; font-variant-numeric: tabular-nums; }
.user-toolbar, .user-filters, .users-footer, .user-panel-actions, .user-panel-heading { display: flex; align-items: center; gap: 10px; }
.user-toolbar { gap: clamp(12px, 2.2vw, 35px); margin-bottom: var(--user-gap); }
.user-search { position: relative; flex: 1 1 auto; min-width: 0; }
.user-search svg { position: absolute; top: 50%; left: 18px; transform: translateY(-50%); pointer-events: none; }
.master-users .user-search input { padding-left: 56px; font-size: clamp(14px, 1.125vw, 18px); }
.user-search input::placeholder { color: #65788e; }
.user-filters { gap: var(--user-gap); }
.user-filters select { width: auto; }
.master-users button, .master-users input, .master-users select { min-height: 40px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 11px; background: #fff; color: inherit; }
.master-users :is(.user-search input, .user-filters select) { min-height: clamp(44px, 3.875vw, 62px); border-color: #e0e3e7; }
.master-users .user-filters select {
  min-width: clamp(125px, 9.625vw, 154px);
  padding-inline: clamp(10px, 1vw, 16px) 33px;
  appearance: none;
  background: white url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' fill='none' stroke='%23506278' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") right 15px center / 16px no-repeat;
}
.master-users .user-filters select:nth-child(2) { min-width: clamp(136px, 10.6875vw, 171px); }
.master-users .user-filters select:nth-child(3) { min-width: clamp(155px, 12.125vw, 194px); }
.has-panel .user-toolbar { flex-wrap: wrap; }
.has-panel .user-search { flex-basis: 100%; }
.has-panel .user-filters { flex-wrap: wrap; }
.master-users button { font-weight: 700; cursor: pointer; }
.master-users button:hover:not(:disabled) { border-color: var(--cyan); }
.master-users button:disabled { opacity: .55; cursor: default; }
.master-users button.accent { border-color: transparent; background: linear-gradient(115deg, #6ad0d5, #17a6b8); color: #123642; }
.users-heading button { display: inline-flex; align-items: center; justify-content: center; gap: 12px; flex-shrink: 0; min-height: clamp(44px, 3.875vw, 62px); padding-inline: clamp(14px, 1.75vw, 28px); font-size: clamp(14px, 1.125vw, 18px); }
.master-users .users-heading button.accent { color: white; text-shadow: 0 1px 3px #14596ba6; }
.users-heading button svg { width: 21px; height: 21px; }
.users-table { overflow-x: auto; }
.users-table table { min-width: 760px; table-layout: fixed; }
.users-table td { overflow-wrap: anywhere; }
.users-table th:nth-child(1) { width: 9.7%; }
.users-table th:nth-child(2), .users-table th:nth-child(3) { width: 23.5%; }
.users-table th:nth-child(4) { width: 20.6%; }
.users-table th:nth-child(6) { width: 10%; }
.users-table th { background: var(--aqua); color: #142031; font-size: clamp(14px, 1.125vw, 18px); letter-spacing: 0; text-transform: none; white-space: nowrap; }
.users-table th:first-child { border-radius: 17px 0 0 17px; }
.users-table th:last-child { border-radius: 0 17px 17px 0; }
.users-table th, .users-table td { padding: 10px clamp(8px, 1vw, 16px); }
.users-table :is(th,td):first-child { padding-left: clamp(14px, 2.5vw, 40px); }
.users-table :is(th,td):last-child { padding-right: 8px; }
.users-table thead tr { height: clamp(51px, 4.625vw, 74px); }
.users-table tbody tr { height: clamp(64px, 6.125vw, 98px); }
.users-table th { border: 0; }
.users-table td { border-color: #e3e7e9; color: #314156; }
.users-table tbody tr:hover, .users-table tr.selected { background: #f3fcfd; }
.users-table .empty { text-align: center; color: #506278; }
.identity { display: flex; align-items: center; gap: clamp(9px, .9vw, 14px); }
.avatar { display: grid; flex: none; width: clamp(34px, 2.75vw, 44px); aspect-ratio: 1; place-items: center; border-radius: 50%; background: var(--aqua); color: var(--cyan); font-weight: 700; }
.pill { display: inline-block; width: fit-content; padding: 8px 16px; border-radius: 999px; background: #e9faf8; color: #007969; font-size: .94em; font-weight: 700; white-space: nowrap; }
.pill.admin { background: #faf1fc; color: #873b9b; }
.pill.active { background: #ebfbf2; color: #087d43; }
.pill.inactive { background: #fdf0f1; color: #b52841; }
.master-users .row-action { min-width: clamp(44px, 3.875vw, 62px); min-height: clamp(36px, 2.75vw, 44px); border-color: #ccebee; background: var(--aqua); letter-spacing: 1px; }
.users-footer { justify-content: space-between; flex-wrap: wrap; padding: var(--user-gap) 0 8px; color: #506278; }
.users-footer label, .users-footer nav { display: flex; align-items: center; flex-wrap: wrap; gap: clamp(8px, 1.125vw, 18px); }
.users-footer label { color: inherit; font: inherit; }
.users-footer select { width: auto; min-width: 65px; }
.master-users .users-footer button { display: inline-flex; align-items: center; gap: 12px; min-height: 45px; padding-inline: 18px; border: 0; border-radius: 999px; background: var(--aqua); color: var(--cyan); }
.master-users .users-footer button:disabled { background: #f2f5f7; color: #526982; opacity: .75; }
.users-footer button span { font-size: 21px; line-height: 1; }
.user-panel { padding: 18px; border: 1px solid var(--border); border-radius: 16px; background: #fff; box-shadow: 0 8px 24px #14324f0d; }
.user-panel-heading { justify-content: space-between; margin-bottom: 16px; }
.user-panel-heading h2 { margin: 0; font-size: 1.15rem; }
.user-profile { margin-bottom: 20px; overflow-wrap: anywhere; }
.user-profile .avatar { width: 58px; height: 58px; font-size: 1.25rem; }
.user-profile > div { display: grid; gap: 4px; }
.user-profile strong { font-size: 1.1rem; }
.user-panel dl { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 12px 16px; margin: 0; padding: 16px 0; border-top: 1px solid var(--border); }
.user-panel dt { color: #425777; }
.user-panel dd { margin: 0; overflow-wrap: anywhere; font-weight: 700; }
.user-panel-actions { justify-content: flex-end; flex-wrap: wrap; margin-top: 12px; }
.master-users .deactivate { color: #a02447; }
.master-users input[type="checkbox"] { min-height: auto; accent-color: var(--cyan); }
.user-dialog { width: min(660px, calc(100% - 28px)); max-height: calc(100dvh - 28px); padding: 0; border: 1px solid #bde6ef; border-radius: 24px; color: inherit; background: #fff; box-shadow: 0 24px 90px #10264259; }
.user-dialog[open] { display: flex; flex-direction: column; animation: dialog-enter .2s ease-out; }
.user-dialog::backdrop { background: #0b21386b; backdrop-filter: blur(5px); }
.dialog-heading { display: flex; align-items: center; justify-content: space-between; padding: 18px 22px; border-bottom: 1px solid #d6edf5; background: linear-gradient(120deg, #dcf8ff, #f7fbff 78%); }
.dialog-heading > div { display: flex; align-items: center; gap: 12px; }
.dialog-heading h2 { margin: 0; font-size: 1.3rem; }
.dialog-symbol { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: #007e98; color: white; font-size: 1.4rem; }
.user-dialog form { display: flex; flex-direction: column; gap: 0; min-height: 0; }
.dialog-body { display: grid; gap: 18px; padding: 20px 22px; overflow: auto; }
.dialog-fields, .access-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.access-grid fieldset { min-width: 0; margin: 0; padding: 10px 12px; border: 1px solid #d6edf5; border-radius: 13px; background: #f5fbfd; }
.access-grid legend { padding: 0 5px; font-weight: 800; }
.access-grid legend span { color: #007e98; }
.access-grid label { padding: 5px 0; overflow-wrap: anywhere; }
.master-users input[type="radio"] { width: auto; min-height: auto; accent-color: var(--cyan); }
.account-choices { max-height: 135px; overflow: auto; margin-top: 5px; padding-left: 9px; border-left: 2px solid #bde6ef; }
.account-choices p, .dialog-body .error { margin: 0; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px; border-top: 1px solid #d6edf5; background: #f9fdff; }
@keyframes dialog-enter { from { opacity: 0; transform: translateY(10px) scale(.985); } }
@media (prefers-reduced-motion: reduce) { .user-dialog[open] { animation: none; } }
@media (max-width: 560px) { .dialog-fields, .access-grid { grid-template-columns: 1fr; } }
@media (min-width: 1220px) { .users-layout.has-panel { grid-template-columns: minmax(0, 1fr) minmax(270px, 27%); } }
@media (max-width: 1219px) { .user-panel { grid-row: 1; } }
@media (max-width: 1150px) {
  .user-toolbar { flex-wrap: wrap; }
  .user-search { flex-basis: 100%; }
  .user-filters { flex-wrap: wrap; }
}
@media (max-width: 600px) {
  .users-heading { align-items: flex-start; flex-direction: column; }
  .user-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
