<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { auth } from '../lib/auth'

defineProps<{ recovery?: boolean }>()

const adminWhatsApp = 'https://wa.me/6288213496432'
const recoveryMessage = 'Halo Admin Pulse, saya lupa password dan ingin memulihkan akses akun.'
const router = useRouter()
const email = ref('')
const password = ref('')
const rememberMe = ref(false)
const passwordVisible = ref(false)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    await router.push('/dashboard')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Login gagal'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <img
      class="login-illustration"
      src="/login-illustration.png"
      width="850"
      height="866"
      alt="Kelola Bisnis Lebih Mudah &amp; Cepat. Satu platform untuk mengelola konten, layanan, dan loyalitas pelanggan dalam satu ekosistem."
    />

    <section class="login-panel">
      <div class="login-card">
        <img class="pulse-logo" src="/pulse-wordmark.png" width="110" height="40" alt="Pulse" />

        <template v-if="recovery">
          <header>
            <h1>Lupa password?</h1>
            <p>Hubungi admin Pulse via WhatsApp untuk memulihkan akses akun Anda.</p>
          </header>
          <a class="login-submit recovery-contact" :href="`${adminWhatsApp}?text=${encodeURIComponent(recoveryMessage)}`" target="_blank" rel="noopener noreferrer">Hubungi admin</a>
          <RouterLink class="admin-button" to="/login">Kembali ke login</RouterLink>
        </template>
        <template v-else>
          <header>
            <h1>Selamat datang kembali</h1>
            <p>Masuk untuk melanjutkan ke dashboard Anda</p>
          </header>

          <form @submit.prevent="submit">
            <div class="field-group">
              <label for="email">Email</label>
              <div class="input-shell">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM3 6l9 7 9-7" /></svg>
                <input id="email" v-model.trim="email" name="email" type="email" autocomplete="email" placeholder="Masukkan email Anda" required />
              </div>
            </div>

            <div class="field-group">
              <label for="password">Password</label>
              <div class="input-shell">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3" /></svg>
                <input id="password" v-model="password" name="password" :type="passwordVisible ? 'text' : 'password'" autocomplete="current-password" placeholder="Masukkan password Anda" required />
                <button class="password-toggle" type="button" :aria-label="passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'" @click="passwordVisible = !passwordVisible">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></svg>
                </button>
              </div>
            </div>

            <div class="form-options">
              <label class="remember"><input v-model="rememberMe" type="checkbox" />Ingat saya</label>
              <RouterLink class="link-button" to="/forgot-password">Lupa password?</RouterLink>
            </div>

            <p v-if="error" class="login-error" role="alert">{{ error }}</p>

            <button class="login-submit" type="submit" :disabled="loading">{{ loading ? 'Memeriksa...' : 'Masuk' }}</button>
            <a class="admin-button" :href="`${adminWhatsApp}?text=Saya%20mau%20daftar`" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-3a8 8 0 0 1 16 0v3M4 14H2v4h4v-4H4zm16 0h2v4h-4v-4h2zm0 4c0 2-1.5 3-4 3" /></svg>
              Hubungi admin
            </a>
          </form>
        </template>
      </div>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  --cyan: #08b9c9;
  --muted: #586879;
  display: grid;
  grid-template-columns: minmax(0, 740px) minmax(0, 540px);
  justify-content: center;
  align-items: center;
  min-height: 100svh;
  color: #080808;
  background: radial-gradient(ellipse 310px 205px at calc(50% + 560px) 72px, #cbf7f8, transparent), white;
}

.login-illustration { display: block; width: 100%; height: auto; }
.login-panel { padding: 32px 15.74% 35px 1.85%; }
.login-card { width: 100%; }

.pulse-logo { display: block; margin-inline: auto; height: auto; }

.login-card header { margin: 24px 0 24px; text-align: center; }
.login-card h1 { margin: 0 0 10px; font-size: 30px; line-height: 36px; letter-spacing: -.55px; }
.login-card header p { margin: 0; color: var(--muted); font-size: 19px; line-height: 23px; }

.login-card form { display: block; }
.field-group + .field-group { margin-top: 20px; }
.field-group > label { display: block; margin-bottom: 10px; color: var(--muted); font-size: 14px; font-weight: 600; line-height: 18px; }
.input-shell { display: flex; align-items: center; height: 52px; border: 1px solid #dcebef; border-radius: 10px; background: white; }
.input-shell:focus-within { border-color: #007b89; box-shadow: 0 0 0 3px rgb(8 185 201 / .18); }
.input-shell:focus-within > svg { color: #007b89; }
.input-shell > svg { flex: 0 0 18px; height: 18px; margin-left: 15px; color: #8190a3; }
.input-shell input { width: 100%; height: 100%; min-width: 0; padding: 0 12px; color: #15181b; border: 0; outline: 0; background: transparent; font-size: 13px; }
.input-shell input::placeholder { color: #778599; }
.password-toggle { display: grid; flex: 0 0 48px; height: 100%; place-items: center; padding: 0; color: #8190a3; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
.password-toggle svg { width: 18px; height: 18px; }
.input-shell svg, .admin-button svg { fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }

.form-options { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 28px 0 21px; font-size: 13px; }
.remember { display: flex; align-items: center; gap: 8px; color: #657487; font-size: inherit; font-weight: 400; cursor: pointer; }
.remember input { width: 22px; height: 22px; margin: 0; padding: 0; appearance: none; border: 1px solid #dce4e8; border-radius: 3px; background: white; cursor: pointer; }
.remember input:checked { border-color: var(--cyan); background: var(--cyan); box-shadow: inset 0 0 0 4px white; }
.link-button { padding: 0; color: #007b89; border: 0; background: transparent; font-size: inherit; font-weight: 700; cursor: pointer; }
.link-button { text-decoration: underline; text-underline-offset: 2px; }
.login-error { margin: 0 0 14px; padding: 10px 12px; color: #8c2f25; border-radius: 10px; background: #fce2dd; font-size: 14px; }

.login-submit, .admin-button { width: 100%; height: 50px; border: 0; border-radius: 10px; cursor: pointer; }
.login-submit { color: white; background: var(--cyan); font-size: 16px; font-weight: 800; }
.recovery-contact { display: flex; align-items: center; justify-content: center; background: #007d89; text-decoration: none; }
.login-submit:disabled { opacity: .62; cursor: wait; }
.admin-button { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 14px; color: #25374a; border: 1px solid #c4eef1; background: #ecfeff; font-size: 15px; text-decoration: none; }
.admin-button svg { width: 20px; height: 20px; }

button:focus-visible, a:focus-visible, .remember input:focus-visible { outline: 2px solid #007b89; outline-offset: 3px; }

@media (hover: hover) {
  .input-shell:hover:not(:focus-within) { border-color: #9fc8d0; }
  .login-submit:hover:not(:disabled) { filter: brightness(.9); box-shadow: 0 5px 16px rgb(8 185 201 / .23); }
  .admin-button:hover, .password-toggle:hover { border-color: #91d7df; background: #d9f8fa; color: #006674; }
  .remember:hover { color: #006674; }
  .link-button:hover { color: #004d57; text-underline-offset: 4px; }
}

.login-submit:active:not(:disabled), .admin-button:active { filter: brightness(.87); }

@media (prefers-reduced-motion: no-preference) {
  .login-card { animation: login-enter 320ms ease-out both; }
  .input-shell, .input-shell > svg, .password-toggle, .remember input, .link-button, .login-submit, .admin-button {
    transition: background-color 160ms, border-color 160ms, box-shadow 160ms, color 160ms, filter 160ms, transform 160ms;
  }
  .login-submit:active:not(:disabled), .admin-button:active { transform: translateY(1px); }
}

@keyframes login-enter {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 800px) {
  .login-page { grid-template-columns: minmax(0, 444px); padding-inline: 24px; background-position: right top; background-image: radial-gradient(ellipse 230px 170px at 100% 0%, #cbf7f8, transparent); }
  .login-illustration { display: none; }
  .login-panel { padding: 32px 0; }
  .login-card h1 { font-size: 28px; }
  .login-card header p { font-size: 16px; }
}
</style>
