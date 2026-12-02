<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { auth } from '../lib/auth'
import { api } from '../lib/api'
import type { AppSettings } from '../types'

type Integration = 'llm' | 'tebar' | 'apify'
type Toast = { type: 'success' | 'error'; message: string }

const form = reactive({
  appName: 'Pulse Content Platform',
  timezone: 'Asia/Jakarta',
  defaultLanguage: 'id',
  llm: { enabled: true, baseUrl: '', model: '', imageModel: '', apiKey: '', apiKeyConfigured: false },
  tebar: { enabled: false, baseUrl: 'https://api.tebar.app/v1', profile: '', apiKey: '', apiKeyConfigured: false },
  apify: { enabled: false, baseUrl: 'https://api.apify.com/v2', apiToken: '', apiTokenConfigured: false },
})

const prompts = ref<AppSettings['contentPrompts']>()
const saving = ref(false)
const testing = reactive<Record<Integration, boolean>>({ llm: false, tebar: false, apify: false })
const toast = ref<Toast | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | undefined

function showToast(type: Toast['type'], message: string) {
  toast.value = { type, message }
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = null }, 6000)
}

function applySettings(settings: AppSettings) {
  form.appName = settings.appName
  form.timezone = settings.timezone
  form.defaultLanguage = settings.defaultLanguage
  prompts.value = settings.contentPrompts
  form.llm = { ...settings.llm, apiKey: '' }
  form.tebar = { ...settings.tebar, profile: settings.tebar.profile ?? '', apiKey: '' }
  form.apify = { ...settings.apify, apiToken: '' }
}

onMounted(async () => {
  try {
    const data = await api<{ settings: AppSettings }>('/settings')
    applySettings(data.settings)
  } catch (cause) {
    showToast('error', cause instanceof Error ? cause.message : 'Gagal memuat pengaturan')
  }
})

onBeforeUnmount(() => { if (toastTimer) clearTimeout(toastTimer) })

async function save() {
  saving.value = true
  try {
    const data = await api<{ settings: AppSettings }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({
        appName: form.appName,
        timezone: form.timezone,
        defaultLanguage: form.defaultLanguage,
        ...(prompts.value ? { contentPrompts: { concept: prompts.value.concept, image: prompts.value.image } } : {}),
        llm: { enabled: form.llm.enabled, baseUrl: form.llm.baseUrl, model: form.llm.model, ...(form.llm.imageModel ? { imageModel: form.llm.imageModel } : {}), ...(form.llm.apiKey ? { apiKey: form.llm.apiKey } : {}) },
        tebar: { enabled: form.tebar.enabled, baseUrl: form.tebar.baseUrl, profile: form.tebar.profile || null, ...(form.tebar.apiKey ? { apiKey: form.tebar.apiKey } : {}) },
        apify: { enabled: form.apify.enabled, baseUrl: form.apify.baseUrl, ...(form.apify.apiToken ? { apiToken: form.apify.apiToken } : {}) },
      }),
    })
    applySettings(data.settings)
    showToast('success', 'Pengaturan berhasil disimpan')
  } catch (cause) {
    showToast('error', cause instanceof Error ? cause.message : 'Gagal menyimpan pengaturan')
  } finally {
    saving.value = false
  }
}

async function testConnection(integration: Integration) {
  testing[integration] = true
  try {
    if (integration === 'llm') {
      const result = await api<{ connected: boolean; modelAvailable: boolean; imageModelAvailable?: boolean }>('/settings/llm/test', { method: 'POST', body: JSON.stringify({ baseUrl: form.llm.baseUrl, model: form.llm.model, ...(form.llm.imageModel ? { imageModel: form.llm.imageModel } : {}), ...(form.llm.apiKey ? { apiKey: form.llm.apiKey } : {}) }) })
      if (!result.modelAvailable) throw new Error('Koneksi berhasil, tetapi model LLM tidak ditemukan')
      if (result.imageModelAvailable === false) throw new Error('Model gambar di Synchronize tidak ditemukan atau tidak didukung.')
      showToast('success', result.imageModelAvailable ? 'Koneksi LLM berhasil. Model ditemukan di katalog. Akses generate gambar diperiksa saat digunakan.' : 'Koneksi LLM berhasil')
    } else if (integration === 'tebar') {
      await api('/settings/tebar/test', { method: 'POST', body: JSON.stringify({ baseUrl: form.tebar.baseUrl, profile: form.tebar.profile || null, ...(form.tebar.apiKey ? { apiKey: form.tebar.apiKey } : {}) }) })
      showToast('success', 'Koneksi Tebar berhasil')
    } else {
      await api('/settings/apify/test', { method: 'POST', body: JSON.stringify({ baseUrl: form.apify.baseUrl, ...(form.apify.apiToken ? { apiToken: form.apify.apiToken } : {}) }) })
      showToast('success', 'Koneksi Apify berhasil')
    }
  } catch (cause) {
    const fallback = `Koneksi ${integration === 'llm' ? 'LLM' : integration === 'tebar' ? 'Tebar' : 'Apify'} gagal`
    showToast('error', cause instanceof Error ? cause.message : fallback)
  } finally {
    testing[integration] = false
  }
}
</script>

<template>
  <Transition name="toast">
    <aside
      v-if="toast"
      :class="['toast-popup', toast.type === 'error' ? 'toast-error' : 'toast-success']"
      :role="toast.type === 'error' ? 'alert' : 'status'"
      aria-live="assertive"
    >
      <span class="toast-symbol">{{ toast.type === 'error' ? '!' : '✓' }}</span>
      <div>
        <strong>{{ toast.type === 'error' ? 'Koneksi gagal' : 'Berhasil' }}</strong>
        <p>{{ toast.message }}</p>
      </div>
      <button type="button" aria-label="Tutup notifikasi" @click="toast = null">×</button>
    </aside>
  </Transition>

  <header class="settings-header">
    <h1>Synchronize</h1>
    <p>Kelola konfigurasi aplikasi, integrasi, dan prompt Content Idea Generator</p>
  </header>

  <form class="settings-canvas" @submit.prevent="save">
    <div class="settings-top-grid">
      <section id="general" class="settings-card general-card">
        <header class="card-titlebar"><span class="section-icon"><DashboardIcon name="settings" /></span><div><h2>General Application</h2><p>Pengaturan dasar aplikasi Pulse</p></div></header>
        <div class="card-body form-stack"><label>Nama Aplikasi<input v-model.trim="form.appName" :disabled="!auth.isAdmin.value" required /></label><label>Zona Waktu<select v-model="form.timezone" :disabled="!auth.isAdmin.value"><option value="Asia/Jakarta">(GMT+07:00) Jakarta, Indonesia</option><option value="Asia/Makassar">(GMT+08:00) Makassar, Indonesia</option><option value="Asia/Jayapura">(GMT+09:00) Jayapura, Indonesia</option><option value="UTC">UTC</option></select></label><label>Bahasa Sistem<select v-model="form.defaultLanguage" :disabled="!auth.isAdmin.value"><option value="id">Bahasa Indonesia</option><option value="en">English</option></select></label></div>
      </section>

      <section id="prompts" class="settings-card agent-card">
        <header class="card-titlebar"><span class="section-icon"><DashboardIcon name="sparkles" /></span><div><h2>Prompt Content Idea Generator</h2><p>Atur prompt untuk generasi Manual dan AI Content Intelligence</p></div></header>
        <div class="prompt-body">
          <div v-if="prompts" class="form-stack prompt-editor">
            <label>Prompt konsep dan caption<textarea v-model="prompts.concept" rows="6" maxlength="10000" required :readonly="!auth.isAdmin.value" /></label>
            <label>Prompt gambar<textarea v-model="prompts.image" rows="7" maxlength="10000" required :readonly="!auth.isAdmin.value" /></label>
            <small>Variabel <code v-pre>{{ratio}}</code> diisi otomatis dengan rasio gambar</small>
            <button v-if="auth.isAdmin.value" type="button" @click="Object.assign(prompts, prompts.defaults)"><DashboardIcon name="refresh" /> Kembalikan prompt bawaan</button>
          </div>
        </div>
      </section>
    </div>

    <section id="integrations" class="integrations-panel">
      <header class="integrations-heading"><span class="section-icon"><DashboardIcon name="network" /></span><div><h2>Integrasi API</h2><p>Kelola koneksi dengan layanan eksternal LLM, Tebar, dan Apify</p></div></header>
      <div class="integration-grid">
        <article class="integration-card"><header><span class="provider-icon"><DashboardIcon name="target" /></span><div><h3>LLM <small>OpenAI-compatible</small></h3><p>Endpoint untuk generate konten</p></div><label class="mini-switch"><input aria-label="Aktifkan LLM" v-model="form.llm.enabled" type="checkbox" /><span class="switch"></span></label></header><div class="integration-fields"><label>LLM Base<input aria-label="LLM Base URL" v-model.trim="form.llm.baseUrl" type="url" placeholder="https://api.example.com/v1" required /></label><label>LLM API key<input v-model.trim="form.llm.apiKey" type="password" autocomplete="new-password" :placeholder="form.llm.apiKeyConfigured ? '••••••••' : 'Masukkan API key'" /></label><label>Model teks<input v-model.trim="form.llm.model" placeholder="gpt-4.1-mini" required /></label><label>Model gambar <small>(opsional)</small><input v-model.trim="form.llm.imageModel" placeholder="nano-banana-2-edit" /><small>Untuk Content Idea Generator, pilih Nano Banana atau model Arusly varian -edit yang memakai Img Produk dan Base Img Style.</small></label></div><footer><code>GET /models atau /api/pricing</code><button type="button" aria-label="Tes koneksi LLM" :disabled="testing.llm" @click="testConnection('llm')"><DashboardIcon name="connection" /> {{ testing.llm ? 'Menguji…' : 'Tes Koneksi' }}</button></footer></article>
        <article class="integration-card"><header><span class="provider-icon"><DashboardIcon name="external" /></span><div><h3>Tebar API</h3><p>Publikasi dan data social media</p></div><label class="mini-switch"><input aria-label="Aktifkan Tebar" v-model="form.tebar.enabled" type="checkbox" /><span class="switch"></span></label></header><div class="integration-fields"><label>Tebar Base<input aria-label="Tebar Base URL" v-model.trim="form.tebar.baseUrl" type="url" required /></label><label>Tebar API key<input v-model.trim="form.tebar.apiKey" type="password" autocomplete="new-password" :placeholder="form.tebar.apiKeyConfigured ? '••••••••' : 'tb_live_...'" /></label><label><span>Tebar Profile <small>(opsional)</small></span><input v-model.trim="form.tebar.profile" placeholder="Profile ID alternatif" /></label></div><footer><code>GET /me</code><button type="button" aria-label="Tes koneksi Tebar" :disabled="testing.tebar" @click="testConnection('tebar')"><DashboardIcon name="connection" /> {{ testing.tebar ? 'Menguji…' : 'Tes Koneksi' }}</button></footer></article>
        <article class="integration-card"><header><span class="provider-icon"><DashboardIcon name="bolt" /></span><div><h3>Apify API</h3><p>Data scraping dan monitoring</p></div><label class="mini-switch"><input aria-label="Aktifkan Apify" v-model="form.apify.enabled" type="checkbox" /><span class="switch"></span></label></header><div class="integration-fields"><label>Apify Base URL<input v-model.trim="form.apify.baseUrl" type="url" required /></label><label>Apify API token<input v-model.trim="form.apify.apiToken" type="password" autocomplete="new-password" :placeholder="form.apify.apiTokenConfigured ? '••••••••' : 'Masukkan API token'" /></label></div><footer><code>GET /users/me</code><button type="button" aria-label="Tes koneksi Apify" :disabled="testing.apify" @click="testConnection('apify')"><DashboardIcon name="connection" /> {{ testing.apify ? 'Menguji…' : 'Tes Koneksi' }}</button></footer></article>
        <div class="integration-illustration" aria-hidden="true">
          <div class="robot-rings"></div>
          <div class="integration-robot">
            <span class="robot-antenna"></span>
            <div class="robot-visor"><span></span><span></span></div>
            <span class="robot-emblem">AI</span>
          </div>
          <div class="robot-orbit">
            <span class="orbit-badge"><b>◎</b> LLM CONNECTED</span>
            <span class="orbit-badge"><b>↗</b> 99.9% UPTIME</span>
            <span class="orbit-badge"><b>↗</b> TEBAR SUPPORT</span>
            <span class="orbit-badge"><b>ϟ</b> APIFY ACTIVE</span>
          </div>
        </div>
      </div>
    </section>
    <div class="save-row">
      <details v-if="prompts" class="prompt-defaults"><summary>Lihat prompt bawaan</summary><h3>Konsep dan caption</h3><pre>{{ prompts.defaults.concept }}</pre><h3>Gambar</h3><pre>{{ prompts.defaults.image }}</pre></details>
      <button v-if="auth.isAdmin.value" class="save-settings" type="submit" :disabled="saving">{{ saving ? 'Menyimpan…' : '✓ Simpan Pengaturan' }}</button>
    </div>
    <p v-if="!auth.isAdmin.value" class="read-only-note">Pengaturan hanya dapat diubah oleh admin.</p>
  </form>
</template>

<style scoped>
.settings-header { margin-bottom: 17px; }
.settings-header h1 { margin: 0; color: #192435; font-size: clamp(25px, 2.35vw, 38px); font-weight: 800; letter-spacing: -.02em; }
.settings-header p { margin: 4px 0 0; color: #53647a; font-size: 13px; line-height: 1.4; }
.settings-canvas { display: grid; gap: 18px; }
.settings-top-grid { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 8fr); gap: 24px; }
.settings-card, .integrations-panel {
  min-width: 0;
  padding: 28px 30px;
  border: 1px solid #e0eff0;
  border-radius: 25px;
  background: #fffffff5;
}
.card-titlebar, .integrations-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 23px;
  border-bottom: 1px solid #e9eef0;
}
.settings-canvas h2, .settings-canvas h3 { margin: 0; color: #111b2c; font-size: 17px; line-height: 1.2; letter-spacing: 0; }
.card-titlebar p, .integrations-heading p, .integration-card header p {
  margin: 5px 0 0;
  color: #53647a;
  font-size: 11.5px;
  line-height: 1.4;
}
.section-icon, .provider-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 46px;
  aspect-ratio: 1;
  border-radius: 50%;
  color: #008c9c;
  background: #eafbfc;
}
.section-icon svg { width: 20px; height: 20px; }
.card-body, .prompt-body { padding-top: 25px; }
.form-stack { display: grid; gap: 25px; }
.form-stack label { gap: 0; }
.form-stack label, .integration-fields label { color: #233449; font-size: 11.5px; font-weight: 600; }
.form-stack :is(input, select, textarea), .integration-fields input {
  display: block;
  width: 100%;
  min-width: 0;
  margin-top: 6px;
  padding: 12px 15px;
  min-height: 45px;
  border: 1px solid #dceff0;
  border-radius: 11px;
  background: #fff;
  color: #142134;
  font: 400 14px/1.35 Inter, sans-serif;
}
.form-stack :is(input, select):disabled { background: #f7f9fa; }
.form-stack :is(input, select, textarea):focus-visible, .integration-fields input:focus-visible {
  outline: 2px solid #078896;
  outline-offset: 2px;
}
.prompt-editor textarea { height: 107px; resize: vertical; }
.prompt-editor > small { margin-top: -20px; color: #53647a; font-size: 11.5px; }
.prompt-editor button, .integration-card footer > *, .save-settings {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 46px;
  padding: 8px;
  border: 1px solid #dceff0;
  border-radius: 9px;
  background: white;
  color: #53647a;
  font: 600 13px/1.2 Inter, sans-serif;
  text-align: center;
}
.prompt-editor button { background: #f6f8fa; border-color: #e7ebef; }
.integration-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; padding-top: 24px; }
.integration-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 346px;
  padding: 18px;
  border: 1px solid #e0eff0;
  border-radius: 16px;
}
.integration-card header { display: grid; grid-template-columns: 31px minmax(0, 1fr) auto; gap: 12px; align-items: center; }
.provider-icon { width: 31px; font-size: 18px; }
.integration-card h3 small {
  display: inline-block;
  padding: 6px 9px;
  border-radius: 999px;
  vertical-align: middle;
  background: #eafbfc;
  color: #087d89;
  font-size: 10px;
}
.mini-switch { position: relative; cursor: pointer; }
.mini-switch input { position: absolute; inset: 0; height: 100%; padding: 0; margin: 0; opacity: 0; cursor: pointer; }
.switch { display: block; width: 47px; height: 22px; border-radius: 999px; background: #a9bac2; }
.switch::after { content: ''; display: block; width: 16px; height: 16px; margin: 3px; border-radius: 50%; background: white; }
.mini-switch input:checked + .switch { background: linear-gradient(105deg, #64c8d1, #17aab9); }
.mini-switch input:checked + .switch::after { transform: translateX(25px); }
.mini-switch input:focus-visible + .switch { outline: 2px solid #087d89; outline-offset: 3px; }
.integration-fields { display: grid; gap: 18px; margin: 23px 0 24px; }
.integration-fields label { display: grid; grid-template-columns: 75px minmax(0, 1fr); gap: 8px; align-items: center; }
.integration-fields label small { display: block; color: #65778a; font-weight: 400; }
.integration-fields input { margin: 0; }
.integration-fields input[type="password"] { background: #f6f8fa; }
.integration-card footer { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-top: auto; }
.integration-card footer button, .save-settings {
  border: 0;
  background: linear-gradient(105deg, #5bc4ce, #1497a9);
  color: #102e36;
}
.settings-canvas button, .prompt-defaults summary { cursor: pointer; }
.settings-canvas button:disabled { opacity: .6; cursor: wait; }
.integration-illustration {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 346px;
  overflow: hidden;
  isolation: isolate;
  container-type: size;
  border: 1px solid #e0eff0;
  border-radius: 16px;
  background: linear-gradient(38deg, #e3fafb, #fff 52%, #e4fafb);
}
.robot-rings {
  position: absolute;
  width: min(96cqw, 112cqh);
  aspect-ratio: 1;
  background: radial-gradient(circle,
    transparent 43%, #81c7cd 43.3%, transparent 43.7%,
    transparent 57%, #b2dade 57.3%, transparent 57.7%,
    transparent 69%, #d0e9ec 69.3%, transparent 69.7%);
}
.integration-robot {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: space-between;
  --robot-width: min(31cqw, 39cqh, 150px);
  width: var(--robot-width);
  aspect-ratio: 5 / 6;
  padding: calc(var(--robot-width) * .13) calc(var(--robot-width) * .11) calc(var(--robot-width) * .16);
  transform: translateY(8%);
  border-radius: 27%;
  background: linear-gradient(150deg, #ddfbff, #bdf2f7);
  box-shadow: 0 8px 25px #21aab51c, inset 0 1px 0 #fff;
}
.robot-antenna {
  position: absolute;
  bottom: 100%;
  left: 48%;
  width: 4%;
  height: 16%;
  background: #11b5c3;
}
.robot-antenna::before {
  position: absolute;
  top: 0;
  left: 50%;
  width: calc(var(--robot-width) * .08);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: #00adbd;
  box-shadow: 0 0 0 calc(var(--robot-width) * .05) #00adbd33;
  content: '';
}
.robot-visor {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  width: 100%;
  aspect-ratio: 1.72;
  border-radius: 25% / 40%;
  background: #182332;
}
.robot-visor span {
  width: calc(var(--robot-width) * .09);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #21d7e3;
  box-shadow: 0 0 0 calc(var(--robot-width) * .032) #138d9c55, 0 0 7px #02c6db;
  animation: robot-look 6s ease-in-out infinite;
}
.robot-emblem {
  display: grid;
  place-items: center;
  width: 64%;
  aspect-ratio: 2.1;
  border-radius: 999px;
  background: #fff;
  color: #087c89;
  font-size: clamp(10px, calc(var(--robot-width) * .1), 15px);
  font-weight: 800;
}
.robot-orbit { position: absolute; inset: 0; }
.orbit-badge:nth-child(1) { --phase: 62.5%; }
.orbit-badge:nth-child(2) { --phase: 87.5%; }
.orbit-badge:nth-child(3) { --phase: 12.5%; }
.orbit-badge:nth-child(4) { --phase: 37.5%; }
.orbit-badge {
  position: absolute;
  inset: 0 auto auto 0;
  offset-path: ellipse(32% 37% at center);
  offset-distance: var(--phase);
  offset-rotate: 0deg;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: .45em .7em;
  border: 1px solid #9acdd2;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 3px 6px #19374628;
  color: #25384b;
  font-size: clamp(8px, 2.75cqw, 13px);
  font-weight: 700;
  white-space: nowrap;
  animation: robot-orbit 24s linear infinite;
}
.orbit-badge b { color: #087c89; font-size: 1.2em; line-height: 1; }
@keyframes robot-orbit { to { offset-distance: calc(var(--phase) + 100%); } }
@keyframes robot-look {
  0%, 100% { transform: translate(0); }
  16%, 28% { transform: translate(-35%, -15%); }
  44%, 58% { transform: translate(38%, 10%); }
  72%, 81% { transform: translate(0); }
  76% { transform: scaleY(.12); }
}
@media (prefers-reduced-motion: reduce) {
  .robot-visor span, .orbit-badge { animation: none; }
}
.save-row { display: flex; align-items: start; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.save-settings { margin-left: auto; padding-inline: 20px; }
.prompt-defaults { min-width: 0; color: #53647a; font-size: 13px; }
.prompt-defaults pre { white-space: pre-wrap; overflow-wrap: anywhere; }
.read-only-note { margin: 0; color: #53647a; }
@media (max-width: 900px) {
  .settings-card, .integrations-panel { padding: 24px; }
}
@media (max-width: 700px) {
  .settings-top-grid, .integration-grid { grid-template-columns: 1fr; gap: 16px; }
  .settings-card, .integrations-panel { padding: 18px; border-radius: 18px; }
  .integration-card { padding: 15px; min-height: 0; }
  .integration-card footer { gap: 10px; }
  .integration-illustration { min-height: 0; aspect-ratio: 382 / 346; }
}
.toast-popup{position:fixed;z-index:100;top:24px;right:24px;display:grid;grid-template-columns:38px 1fr 28px;gap:12px;align-items:center;width:min(420px,calc(100vw - 32px));padding:15px 16px;color:white;border-radius:15px;box-shadow:0 18px 45px #122c3940}.toast-error{background:linear-gradient(135deg,#d94040,#b91c2b)}.toast-success{background:linear-gradient(135deg,#08a98e,#087d72)}.toast-symbol{display:grid;width:34px;height:34px;place-items:center;border-radius:50%;background:#ffffff33;font-size:1.25rem;font-weight:900}.toast-popup strong{display:block}.toast-popup p{margin:2px 0 0;color:inherit;font-size:.83rem}.toast-popup button{color:white;border:0;background:transparent;font-size:1.4rem;cursor:pointer}.toast-enter-active,.toast-leave-active{transition:.22s ease}.toast-enter-from,.toast-leave-to{opacity:0;transform:translateY(-12px)}
</style>
