<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { ApiError, api } from '../lib/api'
import { auth, userModuleLabels } from '../lib/auth'
import type { User } from '../types'

const tabs = [
  { id: 'account', label: 'Akun Saya', icon: 'person' },
  { id: 'access', label: 'Tim & Akses', icon: 'people' },
  { id: 'security', label: 'Keamanan', icon: 'shield' },
] as const
const tab = ref<(typeof tabs)[number]['id']>('account')
const message = ref('')
const error = ref('')
const loading = ref(true)
const loaded = ref(false)
const busy = ref(false)
const user = auth.user
const profile = reactive({ name: '', phone: '' })
const passwords = reactive({ currentPassword: '', newPassword: '' })
const confirmation = ref('')
const visible = reactive({ newPassword: false, confirmation: false })
const initials = computed(() => user.value?.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase())
const role = computed(() => user.value?.role === 'ADMIN' ? 'Admin' : 'User')
const modules = computed(() => Object.entries(userModuleLabels)
  .filter(([key]) => auth.canAccess(key as keyof typeof userModuleLabels))
  .map(([, label]) => label))
const accountCount = computed(() => user.value?.role === 'ADMIN' ? 'Semua' : user.value?.access?.accountIds.length ?? 0)
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' })

function formatDate(value?: string) {
  const date = new Date(value ?? '')
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : '—'
}

function applyUser(next: User) {
  auth.setUser(next)
  profile.name = next.name
  profile.phone = next.phone ?? ''
}

async function loadProfile() {
  loading.value = true
  error.value = ''
  try {
    applyUser((await api<{ user: User }>('/profile', { cache: 'no-store' })).user)
    loaded.value = true
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) {
      window.location.replace('/login')
      return
    }
    error.value = cause instanceof Error ? cause.message : 'Gagal memuat profil'
  } finally {
    loading.value = false
  }
}

onMounted(loadProfile)

async function submit(action: 'profile' | 'password') {
  if (busy.value || !loaded.value) return
  message.value = ''
  error.value = ''
  if (action === 'password' && passwords.newPassword !== confirmation.value) {
    error.value = 'Konfirmasi password tidak cocok'
    return
  }
  busy.value = true
  try {
    if (action === 'profile') {
      const { user: updated } = await api<{ user: User }>('/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profile.name.trim(), phone: profile.phone.trim() || null }),
      })
      applyUser(updated)
      message.value = 'Profil tersimpan'
    } else {
      await api('/profile/password', { method: 'PUT', body: JSON.stringify(passwords) })
      auth.state.user = null
      window.location.assign('/login')
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Perubahan gagal disimpan'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="profile-page">
    <header class="profile-header">
      <h1>Management Account</h1>
      <p>Kelola informasi akun, akses, dan keamanan Anda</p>
    </header>

    <p v-if="loading" role="status">Memuat profil…</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button v-if="!loaded && !loading" type="button" class="profile-button" @click="loadProfile">Coba lagi</button>
    <template v-if="loaded && user">
      <nav class="profile-nav" aria-label="Bagian profil">
        <button v-for="item in tabs" :key="item.id" type="button" :aria-pressed="tab === item.id"
          @click="tab = item.id; message = ''; error = ''">
          <DashboardIcon :name="item.icon" />{{ item.label }}
        </button>
      </nav>
      <p v-if="message" class="success" role="status">{{ message }}</p>

      <div class="profile-layout" :class="`profile-layout--${tab}`">
        <aside v-if="tab === 'account'" class="profile-card identity" aria-label="Ringkasan akun">
          <div class="profile-cover" aria-hidden="true"></div>
          <div class="profile-avatar" aria-hidden="true">{{ initials }}</div>
          <h2>{{ user.name }}</h2>
          <p>{{ user.email }}</p>
          <span class="role-badge">{{ role }}</span>
          <dl class="account-metrics">
            <div><dd>{{ modules.length }}</dd><dt>Modul</dt></div>
            <div><dd>{{ accountCount }}</dd><dt>Akses akun</dt></div>
            <div><dd :class="{ 'active-status': user.isActive }">{{ user.isActive ? 'Aktif' : 'Nonaktif' }}</dd><dt>Status</dt></div>
          </dl>
          <section v-if="auth.canAccess('accounts')" class="linked-accounts">
            <h2>Akun Terhubung</h2>
            <RouterLink to="/accounts">Kelola <span aria-hidden="true">→</span></RouterLink>
          </section>
        </aside>

        <section v-if="tab === 'account'" class="profile-card profile-details">
          <form @submit.prevent="submit('profile')">
            <div class="details-heading">
              <h2><span><DashboardIcon name="badge" /></span> Informasi Akun</h2>
              <button class="profile-button" type="submit" :disabled="busy">Simpan Perubahan</button>
            </div>
            <div class="details-grid">
              <label>Nama Lengkap <span class="required">*</span><input v-model="profile.name" autocomplete="name" required minlength="2" maxlength="120" :disabled="busy" /></label>
              <label>Email<input :value="user.email" type="email" readonly /></label>
              <label>Nomor Telepon<input v-model="profile.phone" type="tel" autocomplete="tel" placeholder="Masukkan nomor telepon" maxlength="30" :disabled="busy" /></label>
              <label>Peran<input :value="role" readonly /></label>
              <label>Akun Dibuat<input :value="formatDate(user.createdAt)" readonly /></label>
              <label>Terakhir Diperbarui<input :value="formatDate(user.updatedAt)" readonly /></label>
            </div>
          </form>
        </section>

        <section v-else-if="tab === 'access'" class="profile-card profile-details">
          <div class="details-heading">
            <h2><span><DashboardIcon name="people" /></span> Tim &amp; Akses</h2>
            <RouterLink v-if="auth.isAdmin.value" class="profile-button" to="/users">Management User</RouterLink>
          </div>
          <h3>Modul yang dapat diakses</h3>
          <ul v-if="modules.length" class="module-list">
            <li v-for="module in modules" :key="module" class="role-badge">{{ module }}</li>
          </ul>
          <p v-else>Belum ada modul yang diberikan.</p>
          <p>Akses akun <strong>{{ accountCount }}</strong></p>
        </section>

        <template v-else>
          <section class="profile-card profile-details">
            <form @submit.prevent="submit('password')">
              <div class="details-heading"><h2><span><DashboardIcon name="key" /></span> Ubah Password</h2></div>
              <div class="details-grid password-grid">
                <label>Password Saat Ini<input v-model="passwords.currentPassword" class="current-password" type="password" autocomplete="current-password" required maxlength="200" :disabled="busy" /></label>
                <div class="password-field">
                  <label for="new-password">Password Baru</label>
                  <input id="new-password" v-model="passwords.newPassword" :type="visible.newPassword ? 'text' : 'password'" autocomplete="new-password" placeholder="Minimal 12 karakter" required minlength="12" maxlength="200" aria-describedby="password-rule" :disabled="busy" />
                  <button type="button" aria-label="Tampilkan password baru" :aria-pressed="visible.newPassword" @click="visible.newPassword = !visible.newPassword"><DashboardIcon name="eye" /></button>
                </div>
                <div class="password-field">
                  <label for="password-confirmation">Konfirmasi Password Baru</label>
                  <input id="password-confirmation" v-model="confirmation" :type="visible.confirmation ? 'text' : 'password'" autocomplete="new-password" placeholder="Ulangi password baru" required maxlength="200" :disabled="busy" />
                  <button type="button" aria-label="Tampilkan konfirmasi password" :aria-pressed="visible.confirmation" @click="visible.confirmation = !visible.confirmation"><DashboardIcon name="eye" /></button>
                </div>
              </div>
              <p id="password-rule">Gunakan minimal 12 karakter, huruf besar, huruf kecil, dan angka.</p>
              <button class="profile-button password-submit" type="submit" :disabled="busy">Perbarui Password</button>
            </form>
          </section>
          <section class="profile-card profile-details">
            <div class="details-heading"><h2>Sesi Aktif</h2></div>
            <div class="session-row">
              <span class="session-icon"><DashboardIcon name="screen" /></span>
              <div><strong>Perangkat ini</strong><small class="active-status">Sesi saat ini</small></div>
            </div>
          </section>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.profile-page {
  --profile-accent: #087d89;
  --profile-border: #d8ecee;
  --profile-muted: #53667b;
  --profile-gradient: linear-gradient(105deg, #69d0d9, #1aabbe);
  color: #192537;
}
.profile-page .profile-header h1 { margin: 0; font-size: clamp(28px, 2.375vw, 38px); letter-spacing: 0; }
.profile-header p { margin: 8px 0 0; color: var(--profile-muted); font-size: clamp(15px, 1.2vw, 19px); }
.profile-nav {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  width: min(100%, 646px);
  margin: clamp(19px, 1.6vw, 26px) 0;
  padding: 8px;
  border: 1px solid var(--profile-border);
  border-radius: 999px;
  background: #fff;
}
.profile-nav button, .profile-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: clamp(44px, 3.5vw, 56px);
  padding: 8px clamp(10px, 2.25vw, 36px);
  border: 0;
  border-radius: 12px;
  color: #102d3a;
  background: var(--profile-gradient);
  font: inherit;
  font-size: clamp(14px, 1.2vw, 19px);
  font-weight: 700;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
.profile-nav button {
  padding-inline: 6px;
  border-radius: inherit;
  color: var(--profile-muted);
  background: transparent;
  font-weight: 500;
}
.profile-nav button:hover { background: #edfafa; }
.profile-nav button[aria-pressed="true"] { color: #102d3a; background: var(--profile-gradient); font-weight: 700; }
.profile-nav svg { flex: none; width: 20px; height: 20px; }
.profile-button:disabled { opacity: .65; cursor: wait; }
.profile-layout { display: grid; align-items: start; gap: clamp(18px, 2.25vw, 36px); }
.profile-layout--account { grid-template-columns: minmax(230px, 1fr) minmax(0, 1.92fr); }
.profile-layout--security { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.profile-card {
  min-width: 0;
  border: 1px solid var(--profile-border);
  border-radius: clamp(22px, 2.25vw, 36px);
  background: white;
}
.identity { overflow: hidden; text-align: center; }
.profile-cover {
  height: clamp(116px, 11vw, 176px);
  margin-inline: -8%;
  border-radius: 0 0 50% 50% / 0 0 28% 28%;
  background: #cefafd;
}
.profile-avatar {
  position: relative;
  display: grid;
  place-items: center;
  width: clamp(104px, 9.75vw, 156px);
  aspect-ratio: 1;
  margin: clamp(-94px, -5.875vw, -62px) auto 14px;
  border: 6px solid white;
  border-radius: 50%;
  color: white;
  background: var(--profile-gradient);
  font-size: clamp(28px, 2.5vw, 40px);
  font-weight: 800;
}
.identity h2 { margin: 0 14px; font-size: clamp(20px, 1.75vw, 28px); letter-spacing: 0; }
.identity p { margin: 16px 14px 14px; color: var(--profile-muted); font-size: clamp(15px, 1.25vw, 20px); }
.role-badge { display: inline-block; padding: 8px 25px; border-radius: 999px; color: var(--profile-accent); background: #e9fbfc; font-weight: 700; }
.identity .role-badge { padding-block: 10px; }
.identity .role-badge, .account-metrics dt { text-transform: uppercase; }
.account-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  margin: clamp(20px, 1.75vw, 28px) clamp(17px, 2.125vw, 34px) 0;
  padding: clamp(20px, 2.125vw, 34px) 0 24px;
  border-block: 1px solid #edf2f3;
}
.account-metrics dd { margin: 0 0 4px; color: var(--profile-accent); font-size: clamp(17px, 1.5vw, 24px); font-weight: 700; }
.account-metrics dt { color: var(--profile-muted); font-size: 12px; }
.active-status, .account-metrics .active-status { color: #087e49; }
.linked-accounts { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: clamp(17px, 1.5vw, 24px) clamp(17px, 2.125vw, 34px) clamp(20px, 2vw, 32px); }
.linked-accounts h2 { margin: 0; font-size: clamp(15px, 1.25vw, 20px); }
.linked-accounts a { color: var(--profile-accent); font-weight: 700; text-decoration: none; }
.linked-accounts a span { margin-left: 8px; }
.profile-details { padding: clamp(20px, 2.5vw, 40px) clamp(20px, 2.75vw, 44px); }
.profile-details form { display: block; }
.details-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: clamp(76px, 6.4375vw, 103px);
  margin-bottom: clamp(22px, 2.1875vw, 35px);
  padding-bottom: clamp(18px, 2.1875vw, 35px);
  border-bottom: 1px solid #e3e8ed;
}
.details-heading h2 { display: flex; align-items: center; gap: clamp(10px, 1.125vw, 18px); margin: 0; font-size: clamp(18px, 1.5vw, 24px); letter-spacing: 0; }
.details-heading h2 span, .session-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: clamp(44px, 4.125vw, 66px);
  aspect-ratio: 1;
  border-radius: 50%;
  color: var(--profile-accent);
  background: #e9fbfc;
}
.details-heading svg, .session-icon svg { width: 44%; height: 44%; }
.details-grid { padding-top: 5px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: clamp(20px, 2.5625vw, 41px); column-gap: clamp(20px, 2.125vw, 34px); }
.details-grid label { display: block; min-width: 0; color: #293849; font-size: clamp(14px, 1vw, 16px); font-weight: 700; }
.details-grid input {
  display: block;
  width: 100%;
  min-height: clamp(48px, 4vw, 64px);
  margin-top: 8px;
  padding: 8px clamp(13px, 1.4vw, 22px);
  border: 1px solid var(--profile-border);
  border-radius: 14px;
  color: #192537;
  background: white;
  font: inherit;
  font-size: clamp(15px, 1.25vw, 20px);
  font-weight: 400;
}
.details-grid input:is([readonly], .current-password) { color: var(--profile-muted); background: #f9fafc; }
.details-grid input::placeholder { color: var(--profile-muted); }
.required { color: #ae2533; }
.module-list { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.password-grid { grid-template-columns: 1fr; }
.password-field { position: relative; }
.password-field input { padding-right: 52px; }
.password-field button {
  display: grid;
  place-items: center;
  position: absolute;
  right: 10px;
  bottom: 0;
  width: 44px;
  height: clamp(48px, 4vw, 64px);
  border: 0;
  color: var(--profile-muted);
  background: transparent;
  cursor: pointer;
}
.password-field button[aria-pressed="true"] { color: var(--profile-accent); }
.password-field svg { width: 22px; height: 22px; }
#password-rule { margin: 8px 0 12px; color: var(--profile-muted); font-size: 14px; }
.password-submit { width: 100%; }
.session-row { display: flex; align-items: center; gap: 12px; padding: 13px; border: 1px solid var(--profile-border); border-radius: 12px; }
.session-icon { width: 54px; border-radius: 10px; }
.session-row small { display: block; margin-top: 4px; }
@media (max-width: 1020px) {
  .profile-layout--account, .profile-layout--security { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .details-grid { grid-template-columns: 1fr; }
  .profile-nav button { gap: 5px; }
  .profile-nav svg { width: 16px; height: 16px; }
}
</style>
