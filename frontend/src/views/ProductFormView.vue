<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DashboardIcon from '../components/DashboardIcon.vue'
import { accountName, listAccounts, platformLogo, platformName, type TebarAccount } from '../lib/accounts'
import { api } from '../lib/api'
import type { Product } from '../types'

const route = useRoute()
const router = useRouter()
const id = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const editing = computed(() => Boolean(id.value))
const saving = ref(false)
const loading = ref(editing.value)
const error = ref('')
const linkedOpen = ref(false)
const multiSelect = ref<HTMLElement | null>(null)
const accounts = ref<TebarAccount[]>([])
const accountOptions = computed(() => accounts.value.filter((account) => account.status === 'active'))
const accountLabels = computed(() => new Map(accounts.value.map((account) => [account.id, accountName(account)])))
const accountsLoading = ref(true)
const accountsError = ref('')
const form = reactive({ name: '', productImage: '', productImageName: '', baseImage: '', baseImageName: '', description: '', productType: '', branding: '', linkedAccounts: [] as string[] })

function closeLinkedAccounts(event: PointerEvent) {
  if (linkedOpen.value && !multiSelect.value?.contains(event.target as Node)) linkedOpen.value = false
}

function readImage(file: File, target: 'product' | 'base') {
  error.value = ''
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { error.value = 'Gambar harus berformat PNG, JPG, atau WebP'; return }
  if (file.size > 5 * 1024 * 1024) { error.value = 'Ukuran gambar maksimal 5MB'; return }
  const reader = new FileReader()
  reader.onload = () => {
    if (target === 'product') { form.productImage = String(reader.result); form.productImageName = file.name }
    else { form.baseImage = String(reader.result); form.baseImageName = file.name }
  }
  reader.onerror = () => { error.value = 'Gambar gagal dibaca' }
  reader.readAsDataURL(file)
}

function onFile(event: Event, target: 'product' | 'base') {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) readImage(file, target)
}

async function optimizeReference(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight))
  if (scale === 1 && source.length <= 400_000) return source

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) return source
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const compressed = canvas.toDataURL('image/webp', 0.86)
  return compressed.startsWith('data:image/webp;base64,') && compressed.length < source.length ? compressed : source
}

async function save() {
  if (!form.productImage || !form.baseImage) { error.value = 'Gambar produk dan base image wajib diisi'; return }
  saving.value = true; error.value = ''
  const body = { name: form.name, productImage: form.productImage, productImageName: form.productImageName, baseImage: form.baseImage, baseImageName: form.baseImageName, description: form.description, productType: form.productType, branding: form.branding, linkedAccounts: [...form.linkedAccounts] }
  try {
    // ponytail: optimize on browser save; migrate stored references only if bulk conversion is needed.
    const productImage = await optimizeReference(body.productImage)
    const baseImage = await optimizeReference(body.baseImage)
    await api(editing.value ? `/products/${id.value}` : '/products', { method: editing.value ? 'PATCH' : 'POST', body: JSON.stringify({ ...body, productImage, baseImage }) })
    await router.push('/products')
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Gagal menyimpan produk' }
  finally { saving.value = false }
}

onMounted(async () => {
  if (!editing.value) return
  try {
    const data = await api<{ product: Product }>(`/products/${id.value}`)
    const product = data.product
    Object.assign(form, { ...product, linkedAccounts: [...product.linkedAccounts] })
  } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Gagal memuat produk' }
  finally { loading.value = false }
})

onMounted(async () => {
  try {
    accounts.value = await listAccounts()
  } catch (cause) {
    accountsError.value = cause instanceof Error ? cause.message : 'Gagal memuat akun Tebar'
  } finally {
    accountsLoading.value = false
  }
})

onMounted(() => document.addEventListener('pointerdown', closeLinkedAccounts))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeLinkedAccounts))
</script>

<template>
  <section class="product-form-page">
    <nav class="breadcrumb" aria-label="Breadcrumb"><RouterLink to="/products">Brand Profile</RouterLink><span aria-hidden="true">›</span><b aria-current="page">{{ editing ? 'Edit Produk' : 'Tambah Produk' }}</b></nav>
    <header><h1>{{ editing ? 'Edit Brand Profile' : 'Tambah Produk Baru' }}</h1><p>{{ editing ? 'Edit brand profile' : 'Buat profil produk' }} untuk kebutuhan konten, promosi, dan distribusi omnichannel</p></header>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p><p v-if="loading">Memuat produk…</p>
    <form v-else @submit.prevent="save">
      <div class="form-card basic-card"><h2><span aria-hidden="true">ⓘ</span> Informasi Dasar</h2><label><span>Nama Produk <b class="required" aria-hidden="true">*</b></span><input v-model.trim="form.name" aria-label="Nama Produk" required maxlength="160" /></label>
        <div class="upload-grid"><label class="upload-label"><span>Gambar Produk <b class="required" aria-hidden="true">*</b></span><small>Foto utama produk (PNG/JPG/WebP, maks. 5MB)</small><input aria-label="Gambar Produk" type="file" accept="image/png,image/jpeg,image/webp" @change="onFile($event, 'product')" /><span class="image-drop"><img v-if="form.productImage" :src="form.productImage" alt="Preview gambar produk" /><b v-else>＋ Pilih gambar produk</b></span></label><label class="upload-label"><span>Base Image Style <b class="required" aria-hidden="true">*</b></span><small>Gambar gaya/template untuk konten (maks. 5MB)</small><input aria-label="Base Image Style" type="file" accept="image/png,image/jpeg,image/webp" @change="onFile($event, 'base')" /><span class="image-drop"><img v-if="form.baseImage" :src="form.baseImage" alt="Preview base image" /><b v-else>＋ Pilih base image</b></span></label></div>
        <aside class="image-note"><span aria-hidden="true">ⓘ</span><div><strong>Keterangan Gambar</strong><p><b>Gambar Produk:</b> foto asli produk yang jelas dan berkualitas.<br /><b>Base Image Style:</b> gaya visual atau template untuk desain konten.</p></div></aside>
      </div>
      <div class="form-card detail-card"><h2><span><DashboardIcon name="badge" /></span> Detail Produk</h2><label><span>Deskripsi Produk <b class="required" aria-hidden="true">*</b></span><textarea v-model.trim="form.description" aria-label="Deskripsi Produk" required maxlength="2000" rows="5"></textarea><small>{{ form.description.length }} / 2000</small></label><label><span>Jenis Produk <b class="required" aria-hidden="true">*</b></span><textarea v-model.trim="form.productType" aria-label="Jenis Produk" required maxlength="500" rows="2"></textarea><small>{{ form.productType.length }} / 500</small></label><label><span>Branding Produk <b class="required" aria-hidden="true">*</b></span><textarea v-model.trim="form.branding" aria-label="Branding Produk" required maxlength="500" rows="2"></textarea><small>{{ form.branding.length }} / 500</small></label>
        <div class="linked-field"><span>Linked Akun</span><div ref="multiSelect" class="multi-select" :class="{ 'has-selection': form.linkedAccounts.length }" @keydown.esc="linkedOpen = false"><button type="button" aria-label="Pilih linked akun" :aria-expanded="linkedOpen" aria-controls="linked-account-options" @click="linkedOpen = !linkedOpen"><span v-if="!form.linkedAccounts.length" class="multi-placeholder">Pilih akun yang terhubung</span><strong aria-hidden="true">⌄</strong></button><div v-if="form.linkedAccounts.length" class="selected-chips"><span v-for="account in form.linkedAccounts" :key="account">{{ accountLabels.get(account) ?? account }} <button type="button" :aria-label="`Lepas ${accountLabels.get(account) ?? account}`" @click="form.linkedAccounts = form.linkedAccounts.filter((id) => id !== account)">×</button></span></div><div v-show="linkedOpen" id="linked-account-options" class="account-menu" role="group" aria-label="Daftar linked akun"><p v-if="accountsLoading" role="status">Memuat akun…</p><p v-else-if="accountsError" role="alert">{{ accountsError }}</p><p v-else-if="!accountOptions.length">Belum ada akun aktif.</p><label v-for="account in accountOptions" :key="account.id"><input v-model="form.linkedAccounts" type="checkbox" :value="account.id" /><span class="account-icon"><img v-if="platformLogo(account.platform)" :src="platformLogo(account.platform)" alt="" width="27" height="27" /></span><span><b>{{ accountName(account) }}</b><small>{{ platformName(account.platform) }}{{ account.username ? ` · ${account.username}` : '' }}</small></span><em>✓</em></label></div></div><small>Pilih satu atau beberapa akun</small></div>
      </div>
      <footer><RouterLink to="/products">Batal</RouterLink><button type="submit" :disabled="saving">{{ saving ? 'Menyimpan…' : 'Simpan Produk' }}</button></footer>
    </form>
  </section>
</template>

<style scoped>
.product-form-page {
  --form-unit: clamp(.72px, .045vw, 1px);
  --form-border: #d8ecef;
  color: #192537;
}
.breadcrumb { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; color: #52647a; }
.breadcrumb a { color: inherit; text-decoration: none; }
.breadcrumb b { color: #087c88; }
.product-form-page > header { margin-bottom: calc(29 * var(--form-unit)); }
.product-form-page h1 { margin: 0; font-size: calc(42 * var(--form-unit)); font-weight: 800; letter-spacing: -.02em; }
.product-form-page > header p { margin: 9px 0 0; color: #52647a; font-size: calc(20 * var(--form-unit)); }
.product-form-page form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: calc(38 * var(--form-unit));
  padding: calc(38 * var(--form-unit));
  border: 1px solid var(--form-border);
  border-radius: 21px;
  background: white;
  box-shadow: 0 15px 36px #42b5c20c;
}
.form-card h2 { display: flex; align-items: center; gap: calc(18 * var(--form-unit)); margin: 0 0 calc(37 * var(--form-unit)); font-size: calc(25 * var(--form-unit)); letter-spacing: 0; }
.form-card h2 span, .image-note > span { display: grid; width: calc(48 * var(--form-unit)); aspect-ratio: 1; flex: none; place-items: center; border-radius: 50%; background: #eafcfd; color: #078595; }
.form-card h2 svg { width: 55%; height: 55%; }
.form-card label, .linked-field { display: grid; gap: calc(14 * var(--form-unit)); color: #52647a; font-size: calc(20 * var(--form-unit)); font-weight: 700; }
.form-card label { margin-bottom: calc(35 * var(--form-unit)); }
.required { color: #c83042; }
.form-card input, .form-card textarea, .multi-select > button { width: 100%; min-height: calc(69 * var(--form-unit)); padding: calc(17 * var(--form-unit)) calc(19 * var(--form-unit)); border: 1px solid var(--form-border); border-radius: 13px; background: #fff; color: #192537; font: 400 calc(18 * var(--form-unit))/1.5 Inter, sans-serif; }
.form-card textarea { height: calc(139 * var(--form-unit)); min-height: 76px; resize: vertical; scrollbar-width: thin; scrollbar-color: #27aab9 #f0f2f7; }
.form-card small { color: #60748a; font-size: calc(15 * var(--form-unit)); font-weight: 400; }
.detail-card > label { position: relative; padding-right: 0; }
.detail-card > label > span { padding-right: 75px; }
.detail-card > label > small { position: absolute; top: .15em; right: 0; }
.upload-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(28 * var(--form-unit)); }
.form-card .upload-label { position: relative; grid-template-rows: auto 1fr auto; gap: calc(8 * var(--form-unit)); margin-bottom: 0; align-items: start; }
.upload-label input { position: absolute; width: 1px; height: 1px; min-height: 0; padding: 0; opacity: 0; }
.image-drop { display: grid; aspect-ratio: 1.09; padding: calc(17 * var(--form-unit)); place-items: center; overflow: hidden; border: 1px dashed #cce5e9; border-radius: 14px; color: #087c88; text-align: center; cursor: pointer; }
.image-drop img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
.upload-label:focus-within .image-drop { outline: 2px solid #118c9d; outline-offset: 2px; }
.image-note { display: flex; align-items: flex-start; gap: calc(18 * var(--form-unit)); margin-top: calc(38 * var(--form-unit)); padding: calc(18 * var(--form-unit)); border: 1px solid var(--form-border); border-radius: 16px; background: #eafcfd; }
.image-note > span { background: #d0f5f8; }
.image-note p { margin: 8px 0 0; color: #52647a; font-size: calc(15 * var(--form-unit)); line-height: 1.5; }
.multi-select { position: relative; display: grid; }
.multi-select > button { display: flex; justify-content: space-between; align-items: center; gap: 10px; text-align: left; cursor: pointer; }
.multi-select.has-selection > button { grid-area: 1 / 1; justify-content: flex-end; }
.selected-chips { grid-area: 1 / 1; align-self: center; z-index: 1; display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 44px 8px 12px; pointer-events: none; }
.selected-chips span { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 999px; background: #eafcfd; color: #087c88; font-size: .85em; }
.selected-chips button { padding: 0 3px; border: 0; color: inherit; background: transparent; pointer-events: auto; cursor: pointer; }
.multi-placeholder { color: #60748a; }
.account-menu{display:grid;max-height:290px;overflow:auto;margin-top:7px;padding:7px;border:1px solid #bce4eb;border-radius:15px;background:white;box-shadow:0 12px 30px #173d4d1c}.account-menu label{display:grid;grid-template-columns:auto 36px 1fr auto;gap:9px;align-items:center;margin:0;padding:10px;border-radius:10px;cursor:pointer}.account-menu label:hover{background:#edfafd}.account-menu input{width:17px;height:17px;margin:0;accent-color:#05b8cd}.account-menu p{margin:8px}.account-icon{display:grid;place-items:center}.account-icon img{object-fit:contain}.account-menu label span:nth-of-type(2){display:grid}.account-menu label small{justify-self:start;color:#71858f;font-size:.7rem;font-weight:500}.account-menu em{display:none;color:#00afc5;font-style:normal;font-weight:900}.account-menu input:checked~em{display:block}
.product-form-page footer { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: calc(28 * var(--form-unit)); }
.product-form-page footer a, .product-form-page footer button { display: inline-grid; min-height: calc(60 * var(--form-unit)); place-items: center; padding: 0 calc(38 * var(--form-unit)); border: 1px solid var(--form-border); border-radius: 14px; color: #52647a; background: white; text-align: center; text-decoration: none; font-size: calc(20 * var(--form-unit)); font-weight: 700; }
.product-form-page footer button { border-color: transparent; color: white; background: var(--product-accent); cursor: pointer; }
.product-form-page footer button:disabled { opacity: .6; }
.form-error { padding: 13px; color: #a41e2d; border-radius: 12px; background: #ffe5e8; }
@media (max-width: 1050px) {
  .product-form-page form { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 500px) {
  .product-form-page form { padding: 16px; }
  .upload-grid { gap: 10px; }
  .product-form-page footer { gap: 10px; }
  .product-form-page footer a, .product-form-page footer button { padding-inline: 16px; }
}
</style>
