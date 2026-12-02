import { expect, test } from '@playwright/test'

const user = { id: 'admin', name: 'Admin Pulse', email: 'admin@example.test', role: 'ADMIN', isActive: true }
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII='
const product = {
  id: 'brand', name: 'Brand Pulse', description: 'Produk demo', linkedAccounts: [],
  productImage: image, baseImage: image, productImageName: 'produk.png', baseImageName: 'referensi.png',
  branding: 'Pulse', productType: 'Demo', createdAt: '2026-11-29T00:00:00Z', updatedAt: '2026-11-29T00:00:00Z',
}
const settings = {
  appName: 'Pulse', timezone: 'Asia/Jakarta', defaultLanguage: 'id',
  contentPrompts: { concept: 'Konsep', image: 'Gambar', defaults: { concept: 'Konsep', image: 'Gambar' } },
  agent: { enabled: false, intervalValue: 1, intervalUnit: 'hours', activeDays: [1], startTime: '08:00', endTime: '20:00' },
  llm: { enabled: false, baseUrl: '', model: '', imageModel: '', apiKeyConfigured: false },
  tebar: { enabled: false, baseUrl: '', profile: null, apiKeyConfigured: false },
  apify: { enabled: false, baseUrl: '', apiTokenConfigured: false },
}
const data: Record<string, unknown> = {
  '/auth/me': { user }, '/profile': { user }, '/users': { users: [user] }, '/settings': { settings },
  '/accounts': { accounts: [] }, '/products': { products: [product] }, '/products/brand': { product },
  '/agent-news': { agents: [], summary: { totalAgents: 0, activeAgents: 0, dataToday: 0, nextSchedule: null } },
  '/agent-news/demo': { agent: { id: 'demo', name: 'Agent Pulse', description: 'Monitoring', status: 'ACTIVE' } },
  '/agent-news/executions': { executions: [], sourceRuns: [] }, '/agent-news/contents': { contents: [] },
  '/content': { items: [] }, '/content/calendar': { items: [] },
}
const pages = [
  ['/login', 'Selamat datang kembali'],
  ['/dashboard', 'Dashboard'], ['/users', 'Management User'], ['/profile', 'Management Account'],
  ['/accounts', 'Social Media Account'], ['/products', 'Brand Profile'], ['/products/new', 'Tambah Produk Baru'],
  ['/products/brand/edit', 'Edit Brand Profile'], ['/agent-news', 'AI Content Intelligence'],
  ['/agent-news/demo', 'Agent Pulse'], ['/content', 'Content Idea Generator'], ['/content/new', 'Buat Konten Baru'],
  ['/calendar', 'Content Plan'], ['/settings', 'Synchronize'],
] as const

test.describe.configure({ mode: 'parallel' })

for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
  test(`Pulse fits ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname.slice(4)
      return route.fulfill({ json: { success: true, data: data[path] ?? {} } })
    })

    for (const [path, title] of pages) {
      await test.step(path!, async () => {
        await page.goto(path)
        const heading = page.getByRole('heading', { name: title, exact: true })
        await expect(heading).toBeVisible()
        await expect(heading).toHaveCSS('font-family', 'Inter, sans-serif')
        if (width < 900 && path !== '/login') {
          const nav = page.getByRole('navigation', { name: 'Navigasi utama' })
          const modulePath = '/' + path.split('/')[1]
          await expect.soft(nav.locator(`a[href="${modulePath}"]`)).toBeInViewport({ ratio: 0.99 })
        }
        if (width < 700 && path === '/calendar') {
          await page.getByRole('button', { name: 'Bulan', exact: true }).click()
          const grid = page.getByRole('region', { name: 'Kisi kalender publikasi' })
          await grid.focus()
          await page.keyboard.press('ArrowRight')
          await expect.poll(() => grid.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
        }
        const interLoaded = await page.evaluate(async () =>
          (await document.fonts.load('400 16px Inter')).some(font => font.status === 'loaded'),
        )
        expect(interLoaded).toBe(true)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect.soft(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(1)
      })
    }
    expect(errors).toEqual([])
  })
}
