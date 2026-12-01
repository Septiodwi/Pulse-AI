<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DashboardIcon from '../components/DashboardIcon.vue'
import { auth } from '../lib/auth'

const router = useRouter()
const route = useRoute()
const productsWorkspace = computed(() => /^\/products(?:\/|$)/.test(route.path))
const contentWorkspace = computed(() => /^\/content(?:\/|$)/.test(route.path))
const agentWorkspace = computed(() => route.path === '/agent-news')
const styledWorkspace = computed(() => ['/dashboard', '/users', '/accounts', '/profile', '/settings', '/calendar'].includes(route.path) || productsWorkspace.value || contentWorkspace.value)
const mainNav = ref<HTMLElement>()
watchPostEffect(async () => {
  const path = route.path
  const modulePath = '/' + (path.split('/')[1] ?? '')
  const nav = mainNav.value
  if (!nav || nav.scrollWidth <= nav.clientWidth) return
  const link = nav.querySelector<HTMLAnchorElement>(`a[href="${CSS.escape(modulePath)}"]`)
  if (!link) return
  await document.fonts.ready
  if (route.path !== path || !link.isConnected) return
  const bounds = nav.getBoundingClientRect()
  const item = link.getBoundingClientRect()
  if (item.left < bounds.left || item.right > bounds.right) {
    nav.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2
  }
})

const accountMenu = ref<HTMLDetailsElement>()
const accountTrigger = ref<HTMLElement>()
const loggingOut = ref(false)
const logoutError = ref(false)

function closeAccountMenu(restoreFocus = false) {
  if (!accountMenu.value?.open) return
  accountMenu.value.open = false
  if (restoreFocus) accountTrigger.value?.focus()
}

function closeOnFocusOut(event: FocusEvent) {
  if (!(event.relatedTarget instanceof Node) || !accountMenu.value?.contains(event.relatedTarget)) closeAccountMenu()
}

async function logout() {
  loggingOut.value = true
  logoutError.value = false
  try {
    await auth.logout()
    await router.push('/login')
  } catch {
    logoutError.value = true
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--styled': styledWorkspace, 'app-shell--calendar': route.path === '/calendar', 'app-shell--products': productsWorkspace, 'app-shell--agent': agentWorkspace, 'app-shell--content': contentWorkspace, 'app-shell--profile': route.path === '/profile', 'app-shell--settings': route.path === '/settings' }">
    <header class="app-topbar">
      <RouterLink class="pulse-brand" to="/dashboard"><img src="/pulse-wordmark.png" width="144" height="52" alt="Pulse" /></RouterLink>
      <details ref="accountMenu" class="dashboard-user" @focusout="closeOnFocusOut" @keydown.esc="closeAccountMenu(true)">
        <summary ref="accountTrigger">
          <b aria-hidden="true">{{ auth.user.value?.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() }}</b>
          <span><strong>{{ auth.user.value?.name }}</strong><small>{{ auth.user.value?.role === 'ADMIN' ? 'Admin' : auth.user.value?.role }}</small></span>
          <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </summary>
        <div class="account-panel">
          <RouterLink to="/profile" @click="closeAccountMenu(true)"><DashboardIcon name="profile" /> Management Account</RouterLink>
          <button type="button" :aria-disabled="loggingOut" @click="!loggingOut && logout()">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17l5-5-5-5m5 5H3m10-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></svg>
            {{ loggingOut ? 'Sedang keluar…' : 'Keluar' }}
          </button>
          <p v-if="logoutError" role="alert">Gagal keluar. Coba lagi.</p>
        </div>
      </details>
    </header>
    <aside class="app-sidebar">
      <nav ref="mainNav" aria-label="Navigasi utama">
        <RouterLink to="/dashboard"><i><DashboardIcon name="dashboard" /></i><span>Dashboard</span></RouterLink>
        <RouterLink v-if="auth.isAdmin.value" to="/users"><i><DashboardIcon name="people" /></i><span>Management User</span></RouterLink>
        <RouterLink v-if="auth.canAccess('accounts')" to="/accounts"><i><DashboardIcon name="accounts" /></i><span>Social Media Account</span></RouterLink>
        <RouterLink v-if="auth.canAccess('products')" to="/products" :class="{ 'content-active': productsWorkspace }"><i><DashboardIcon name="box" /></i><span>Brand Profile</span></RouterLink>
        <RouterLink v-if="auth.canAccess('content')" to="/content" active-class="content-active"><i><DashboardIcon name="idea" /></i><span>Content Idea Generator</span></RouterLink>
        <RouterLink v-if="auth.canAccess('content')" to="/calendar" aria-label="Content Plan"><i><DashboardIcon name="calendar" /></i><span>Content Plan</span></RouterLink>
        <RouterLink v-if="auth.canAccess('agent-news')" to="/agent-news"><i><DashboardIcon name="sparkles" /></i><span>AI Content Intelligence</span></RouterLink>
        <RouterLink v-if="auth.canAccess('settings')" to="/settings"><i><DashboardIcon name="settings" /></i><span>Synchronize</span></RouterLink>
        <RouterLink to="/profile"><i><DashboardIcon name="profile" /></i><span>Management Account</span></RouterLink>
      </nav>
    </aside>

    <section class="app-workspace">
      <main class="app-content"><RouterView /></main>
    </section>
  </div>
</template>

<style scoped>
.app-shell {
  display: grid;
  grid-template-columns: clamp(186px, 16.5vw, 224px) minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  min-height: 100vh;
  color: #0c2238;
  background: radial-gradient(circle at 88% 3%, #e8fbff, transparent 22%), linear-gradient(135deg, #fff, #f8fcff 48%, #eefaff);
}
.app-sidebar {
  border-inline-end: 1px solid #e0eff0;
  background: radial-gradient(ellipse 90% 32% at 27% 96%, #e6fbfc, transparent), white;
}
.app-topbar {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 90px;
  padding-inline: clamp(14px, 2.13vw, 29px) clamp(16px, 6.62vw, 90px);
  border-top: 8px solid #f2f2f2;
  background: #fff;
}
.pulse-brand { flex: none; }
.pulse-brand img { display: block; height: auto; }
.app-sidebar nav {
  position: sticky;
  top: 0;
  display: grid;
  gap: clamp(5px, .5vw, 8px);
  max-height: 100dvh;
  overflow-y: auto;
  padding: 16px 10px 20px;
}
.app-sidebar nav a {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  min-height: 46px;
  padding: 7px 10px;
  border-radius: clamp(12px, .9375vw, 15px);
  color: #5e748b;
  text-decoration: none;
  font-size: .8125rem;
  font-weight: 500;
  line-height: 1.35;
}
.app-sidebar nav a i { display: grid; aspect-ratio: 1; place-items: center; border-radius: 10px; background: #effafb; color: #607e96; }
.app-sidebar nav a i svg { width: 60%; height: 60%; }
.app-sidebar nav a:hover { background: #f0f8fb; }
.app-sidebar nav a.router-link-exact-active, .app-sidebar nav a.content-active { color: #087d89; font-weight: 600; background: #e9fbfc; box-shadow: inset 3px 0 #09b6c3; }
.app-sidebar nav a.router-link-exact-active i, .app-sidebar nav a.content-active i { color: #087d89; background: #d4f5f7; }
.app-sidebar a:focus-visible{outline:2px solid #087a91;outline-offset:-2px}
.app-workspace { min-width: 0; }
.app-content { width: 100%; max-width: 1680px; margin-inline: auto; padding: 18px clamp(16px, 1.8vw, 28px) 32px; overflow-wrap: anywhere; }
.app-content :deep(h1){
  font-size:clamp(1.5rem, 1.25rem + .6vw, 2rem);
  line-height:1.12;
}
.app-content :deep(fieldset){min-inline-size:0}
.app-content :deep(:is(input,select,textarea)){max-inline-size:100%}
.app-content :deep(:is(.table-wrap,.users-table,.product-table-wrap,.table-scroll)){
  min-inline-size:0;
  max-inline-size:100%;
  overflow-x:auto;
}

.app-shell--styled {
  background: radial-gradient(ellipse 62% 40% at 100% 15%, #dcf6f8, transparent), #f4f8fa;
}
.app-shell--products {
  background: radial-gradient(ellipse 70% 52% at 100% 16%, #dff7f9, transparent), #f6f8fa;
}
.app-shell--products .app-content { --product-accent: linear-gradient(105deg, #50bdc7, #1499ac); }
.app-shell--content {
  background: radial-gradient(ellipse 68% 48% at 100% 15%, #dff7f9, transparent), #f6f8fa;
}


.app-shell--agent {
  background: radial-gradient(ellipse 72% 51% at 100% 18%, #dff7f9, transparent), #f6f7f9;
}

.app-shell--profile {
  background: radial-gradient(ellipse 67% 54% at 100% 16%, #e0f8fa, transparent), #f8f9fb;
}

.dashboard-user { position: relative; z-index: 2; min-width: 0; font-size: 1rem; transform: translateY(-4px); }
.dashboard-user summary { display: flex; align-items: center; gap: 14px; color: #131d2d; list-style: none; cursor: pointer; }
.dashboard-user summary::-webkit-details-marker { display: none; }
.dashboard-user summary b { display: grid; width: 45px; flex: none; font-size: 1.125rem; aspect-ratio: 1; place-items: center; border-radius: 50%; background: linear-gradient(#42bec9, #0babb9); color: #fff; }
.dashboard-user summary small { margin-top: 3px; color: #54677d; font-size: .875rem; }
.dashboard-user summary > span { min-width: 0; }
.dashboard-user summary strong, .dashboard-user summary small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dashboard-user summary svg { flex: none; }
.dashboard-user summary:focus-visible { outline: 2px solid #087a91; outline-offset: 4px; }
.dashboard-user[open] summary > svg { rotate: 180deg; }
.account-panel {
  position: absolute;
  inset: calc(100% + 8px) 0 auto auto;
  width: max(100%, 184px);
  max-width: calc(100vw - 32px);
  padding: 5px;
  border: 1px solid #e0eff0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 8px 24px #13283d24;
}
.account-panel :is(a, button) {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #131d2d;
  font: inherit;
  font-size: .875rem;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
.account-panel svg { width: 16px; height: 16px; flex: none; }
.account-panel :is(a, button):hover { background: #effafb; }
.account-panel :is(a, button):focus-visible { outline: 2px solid #087a91; outline-offset: -2px; }
.account-panel button, .account-panel p { color: #a02738; }
.account-panel p { margin: 4px 10px; font-size: .8125rem; }
.app-shell--calendar {
  background: radial-gradient(ellipse 70% 43% at 100% 9%, #def7f9, transparent), #f6f7f9;
}
@media (max-width: 900px) {
  .app-shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto 1fr; }
  .app-sidebar { border-inline-end: 0; }
  .app-topbar { height: 68px; }
  .pulse-brand img { width: 108px; height: auto; transform: none; }
  .dashboard-user { font-size: .9375rem; transform: none; }
  .dashboard-user summary { gap: 8px; }
  .dashboard-user summary b { width: 36px; font-size: .9375rem; }
  .app-sidebar nav { position: static; display: flex; max-height: none; overflow-x: auto; padding: 12px 14px 9px; }
  .app-sidebar nav a { grid-template-columns: 28px auto; flex: none; min-height: 40px; }
}
.app-shell--settings {
  color: #172234;
  background: radial-gradient(ellipse 65% 37% at 100% 7%, #ddf7f9, transparent), #f6f8fa;
}


</style>
