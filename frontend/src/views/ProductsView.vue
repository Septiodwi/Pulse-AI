<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import DashboardIcon from '../components/DashboardIcon.vue'
import { auth } from '../lib/auth'
import { accountName, listAccounts } from '../lib/accounts'
import { api } from '../lib/api'
import type { Product } from '../types'

const products = ref<Product[]>([])
const search = ref('')
const accountFilter = ref('')
const loading = ref(true)
const error = ref('')
const selected = ref<Product | null>(null)

const accountLabels = ref(new Map<string, string>())
const linkedAccountName = (id: string) => accountLabels.value.get(id) ?? id
const accounts = computed(() => [...new Set(products.value.flatMap((product) => product.linkedAccounts))].sort())
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  return products.value.filter((product) => {
    const matchesSearch = !term || [product.name, product.description, product.productType, product.branding].some((value) => value.toLowerCase().includes(term))
    return matchesSearch && (!accountFilter.value || product.linkedAccounts.includes(accountFilter.value))
  })
})

const page = ref(1)
const pageSize = ref(5)
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const visibleProducts = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch([search, accountFilter, pageSize], () => { page.value = 1 })
watch(pageCount, (count) => { page.value = Math.min(page.value, count) })

function imageSize(source: string) {
  const data = source.match(/^data:image\/[^;,]+;base64,([\s\S]*)$/)?.[1]
  if (!data) return ''
  const padding = data.endsWith('==') ? 2 : Number(data.endsWith('='))
  return `${Math.max(1, Math.round((data.length * 3 / 4 - padding) / 1024))} KB`
}

async function loadProducts() {
  loading.value = true
  error.value = ''
  try {
    const data = await api<{ products: Product[] }>('/products')
    products.value = data.products
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal memuat produk'
  } finally {
    loading.value = false
  }
}

async function remove(product: Product) {
  if (!window.confirm(`Hapus ${product.name}?`)) return
  try {
    await api(`/products/${product.id}`, { method: 'DELETE' })
    products.value = products.value.filter((item) => item.id !== product.id)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal menghapus produk'
  }
}

onMounted(loadProducts)
onMounted(() => {
  void listAccounts()
    .then((items) => { accountLabels.value = new Map(items.map((account) => [account.id, accountName(account)])) })
    .catch(() => { accountLabels.value = new Map() })
})
</script>

<template>
  <section class="products-page">
    <header class="products-header">
      <div><h1>Brand Profile</h1><p>Kelola profil produk untuk kebutuhan konten dan branding</p></div>
      <RouterLink class="add-product" to="/products/new"><DashboardIcon name="add" /> Tambah Produk</RouterLink>
    </header>

    <div class="product-panel">
      <div class="product-filters">
        <label class="search-field"><span class="search-icon" aria-hidden="true"></span><input v-model="search" aria-label="Cari produk" placeholder="Cari nama produk, deskripsi, atau brand ..." /></label>
        <label class="account-filter"><select v-model="accountFilter" aria-label="Filter linked akun"><option value="">Semua Linked Akun</option><option v-for="account in accounts" :key="account" :value="account">{{ linkedAccountName(account) }}</option></select></label>
      </div>
      <p v-if="error" class="product-error" role="alert">{{ error }}</p>
      <p v-if="loading" class="empty-state">Memuat produk…</p>
      <p v-else-if="!filtered.length" class="empty-state">{{ search || accountFilter ? 'Produk tidak ditemukan.' : 'Belum ada profil produk.' }}</p>
      <div v-else class="product-table-wrap" tabindex="0" role="region" aria-label="Tabel produk dengan gulir horizontal">
        <table class="product-table">
          <thead><tr><th>Nama</th><th>Img Produk</th><th>Base Img Style</th><th>Deskripsi Produk</th><th>Jenis Produk</th><th>Branding Produk</th><th>Linked Akun</th><th>Aksi</th></tr></thead>
          <tbody><tr v-for="product in visibleProducts" :key="product.id">
            <td><RouterLink class="product-name" :to="`/products/${product.id}/edit`">{{ product.name }}</RouterLink></td>
            <td><div class="image-file">
              <img :src="product.productImage" :alt="`Gambar ${product.name}`" />
              <div><strong :title="product.productImageName">{{ product.productImageName }}</strong><small v-if="imageSize(product.productImage)">{{ imageSize(product.productImage) }}</small></div>
            </div></td>
            <td><div class="image-file">
              <img :src="product.baseImage" :alt="`Base style ${product.name}`" />
              <div><strong :title="product.baseImageName">{{ product.baseImageName }}</strong><small v-if="imageSize(product.baseImage)">{{ imageSize(product.baseImage) }}</small></div>
            </div></td>
            <td><p>{{ product.description }}</p></td><td><p>{{ product.productType }}</p></td><td><p>{{ product.branding }}</p></td>
            <td><div class="account-chips"><span v-for="account in product.linkedAccounts" :key="account">{{ linkedAccountName(account) }}</span><small v-if="!product.linkedAccounts.length">—</small></div></td>
            <td><div class="product-actions"><RouterLink :to="`/products/${product.id}/edit`" aria-label="Edit produk">✎</RouterLink><button type="button" aria-label="Lihat produk" @click="selected = product">◉</button><button v-if="auth.isAdmin.value" class="delete" type="button" aria-label="Hapus produk" @click="remove(product)">♲</button></div></td>
          </tr></tbody>
        </table>
      </div>
      <footer v-if="!loading" class="product-pagination">
        <label>Menampilkan:
          <select v-model.number="pageSize" aria-label="Jumlah produk per halaman">
            <option v-for="size in [5, 10, 25]" :key="size" :value="size">{{ size }}</option>
          </select>
          <span>dari {{ filtered.length }} data</span>
        </label>
        <div>
          <button type="button" :disabled="page <= 1" @click="page--"><span aria-hidden="true">‹</span> Sebelumnya</button>
          <button type="button" :disabled="page >= pageCount" @click="page++">Berikutnya <span aria-hidden="true">›</span></button>
        </div>
      </footer>
    </div>

    <div v-if="selected" class="product-modal" role="dialog" aria-modal="true" aria-label="Detail produk" @click.self="selected = null">
      <article><button class="modal-close" type="button" aria-label="Tutup" @click="selected = null">×</button><div class="modal-images"><img :src="selected.productImage" :alt="selected.name" /><img :src="selected.baseImage" alt="Base image style" /></div><h2>{{ selected.name }}</h2><p>{{ selected.description }}</p><dl><dt>Jenis produk</dt><dd>{{ selected.productType }}</dd><dt>Branding</dt><dd>{{ selected.branding }}</dd><dt>Linked akun</dt><dd>{{ selected.linkedAccounts.map(linkedAccountName).join(', ') || '—' }}</dd></dl></article>
    </div>
  </section>
</template>

<style scoped>
.products-page {
  --list-unit: clamp(.8px, .0625vw, 1px);
  color: #192537;
}
.products-header { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: calc(27 * var(--list-unit)); }
.products-header h1 { margin: 0; font-size: calc(38 * var(--list-unit)); letter-spacing: -.02em; font-weight: 800; }
.products-header p { margin: 7px 0 0; color: #52647a; font-size: calc(19 * var(--list-unit)); }
.add-product { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 12px; min-height: calc(63 * var(--list-unit)); padding: 0 28px; border-radius: 15px; color: white; background: var(--product-accent); text-decoration: none; font-size: calc(18 * var(--list-unit)); font-weight: 700; }
.add-product svg { width: 21px; height: 21px; }
.product-panel { padding: calc(35 * var(--list-unit)) calc(27 * var(--list-unit)); border: 1px solid #d4eef1; border-radius: 20px; background: white; box-shadow: 0 15px 36px #42b5c20c; }
.product-filters { display: flex; gap: calc(35 * var(--list-unit)); margin-bottom: calc(26 * var(--list-unit)); }
.search-field { display: flex; flex: 1; align-items: center; gap: 16px; min-width: 0; padding: 0 19px; border: 1px solid #dfe3ea; border-radius: 15px; }
.search-field:focus-within { outline: 2px solid #118c9d; outline-offset: 2px; }
.search-icon { position: relative; flex: none; width: 22px; height: 22px; border: 2px solid #111c2e; border-radius: 50%; }
.search-icon::after { position: absolute; right: -4px; bottom: -2px; width: 7px; height: 2px; background: #111c2e; transform: rotate(45deg); content: ""; }
.search-field input { min-height: calc(60 * var(--list-unit)); padding: 0; border: 0; outline: none; color: #192537; font-weight: 400; font-size: calc(19 * var(--list-unit)); }
.search-field input::placeholder { color: #687e98; }
.account-filter { position: relative; flex: 0 0 calc(215 * var(--list-unit)); }
.account-filter::after { position: absolute; top: 50%; right: 20px; width: 7px; height: 7px; border: solid #52647a; border-width: 0 1.5px 1.5px 0; transform: translateY(-70%) rotate(45deg); pointer-events: none; content: ""; }
.account-filter select, .product-pagination select { color: #28394c; border-color: #dfe3ea; }
.account-filter select { height: 100%; padding: 0 36px 0 16px; appearance: none; font-weight: 400; border-radius: 15px; font-size: calc(16 * var(--list-unit)); }
.product-table-wrap { container-type: inline-size; overflow-x: auto; margin-bottom: calc(26 * var(--list-unit)); padding-bottom: calc(25 * var(--list-unit)); scrollbar-color: #22a7b8 #f0f2f7; }
.product-table-wrap::-webkit-scrollbar { height: 10px; }
.product-table-wrap::-webkit-scrollbar-track { border-radius: 999px; background: #f0f2f7; }
.product-table-wrap::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--product-accent); }
.product-table { width: calc(max(940px, 100cqw) + 520px); table-layout: fixed; border-collapse: separate; border-spacing: 0; }
.product-table th { height: calc(76 * var(--list-unit)); padding: 0 18px; border: 0; color: #101b2b; background: #eafcfd; text-transform: none; font-size: calc(18 * var(--list-unit)); letter-spacing: 0; }
.product-table th:first-child { width: max(133px, 16cqw); padding-left: calc(39 * var(--list-unit)); border-radius: 17px 0 0 17px; }
.product-table th:nth-child(2), .product-table th:nth-child(3) { width: max(220px, 23.5cqw); }
.product-table th:nth-child(4) { width: max(185px, 19.7cqw); }
.product-table th:nth-child(5) { width: max(182px, 17.3cqw); }
.product-table th:last-child { width: 155px; border-radius: 0 17px 17px 0; }
.product-table td { height: calc(141 * var(--list-unit)); padding: 15px 18px; border-bottom: 1px solid #e8ebed; color: #344457; vertical-align: middle; font-size: calc(16 * var(--list-unit)); }
.product-table td:first-child { padding-left: calc(39 * var(--list-unit)); }
.product-name { color: inherit; font-weight: 700; text-decoration: none; }
.product-name:hover { text-decoration: underline; }
.image-file { display: flex; align-items: center; gap: calc(14 * var(--list-unit)); padding: calc(12 * var(--list-unit)); border: 1px solid #d4eef1; border-radius: 15px; }
.image-file img { width: calc(66 * var(--list-unit)); height: calc(60 * var(--list-unit)); border-radius: 8px; object-fit: contain; }
.image-file div { min-width: 0; }
.image-file strong { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.image-file small { color: #687e98; }
.product-table td p { display: -webkit-box; margin: 0; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-height: 1.2; }
.product-pagination, .product-pagination label, .product-pagination div { display: flex; align-items: center; gap: 18px; }
.product-pagination { justify-content: space-between; flex-wrap: wrap; }
.product-pagination label { color: #52647a; font-weight: 400; font-size: calc(16 * var(--list-unit)); }
.product-pagination select { width: auto; min-width: 75px; padding: 10px 12px; }
.product-pagination button { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 18px; border: 0; border-radius: 99px; background: #eafcfd; color: #087c88; cursor: pointer; }
.product-pagination button:disabled { background: #f6f8fa; color: #687e98; cursor: default; }
.product-pagination button span { font-size: 24px; }
.account-chips{display:flex;flex-wrap:wrap;gap:5px}.account-chips span{padding:6px 9px;border:1px solid #9fe2ec;border-radius:999px;background:#ecfbfd;font-size:.73rem;font-weight:800}.product-actions{display:flex;gap:7px}.product-actions a,.product-actions button{display:grid;width:36px;height:36px;place-items:center;color:#00aec6;border:1px solid #caedf2;border-radius:11px;background:#effbfc;text-decoration:none;cursor:pointer}.product-actions .delete{color:#e53838;background:#fff1f1}.empty-state{padding:70px 20px;color:#66808f;text-align:center}.product-error{padding:12px;color:#a91f2c;border-radius:10px;background:#ffe7e9}.product-modal{position:fixed;z-index:200;inset:0;display:grid;padding:20px;place-items:center;background:#05223580}.product-modal article{position:relative;width:min(650px,100%);max-height:90vh;overflow:auto;padding:28px;border-radius:24px;background:white;box-shadow:0 24px 70px #00172555}.modal-close{position:absolute;right:18px;top:14px;border:0;background:transparent;font-size:2rem;cursor:pointer}.modal-images{display:grid;grid-template-columns:1fr 1fr;gap:12px}.modal-images img{width:100%;height:210px;object-fit:cover;border-radius:16px}.product-modal h2{margin:20px 0 8px}.product-modal dl{display:grid;grid-template-columns:120px 1fr;gap:10px;margin-bottom:0}.product-modal dt{font-weight:900}.product-modal dd{margin:0}.product-modal article:focus{outline:none}
@media (max-width: 760px) {
  .products-header { align-items: flex-start; flex-direction: column; }
  .product-filters { flex-direction: column; gap: 12px; }
  .account-filter { flex-basis: auto; }
  .account-filter select { min-height: 44px; }
  .product-panel { padding: 14px; }
  .modal-images, .product-modal dl { grid-template-columns: 1fr; }
  .product-modal dd { margin-bottom: 8px; }
}
</style>
