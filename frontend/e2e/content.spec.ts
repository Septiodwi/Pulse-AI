import { expect, test } from '@playwright/test'

test('Content Idea Generator filters the list and saves a regenerated preview', async ({ page }) => {
  const item = {
    id: 'content-1', title: 'Konten Kahf', status: 'DRAFT', source: 'MANUAL',
    productId: '1', productName: 'FIX PRODUK', caption: 'Caption awal',
    image: '/platforms/instagram.svg', createdAt: '2026-11-29T00:00:00Z', history: [],
  }
  const response = (data: object) => ({ json: { success: true, data } })
  await page.route('**/api/auth/me', route => route.fulfill(response({
    user: { id: 'admin', name: 'Pulse Admin', role: 'ADMIN', isActive: true },
  })))
  await page.route('**/api/auth/csrf', route => route.fulfill(response({ csrfToken: 'test' })))
  await page.route('**/api/products', route => route.fulfill(response({ products: [{ id: '1', name: 'FIX PRODUK' }] })))
  await page.route('**/api/content', route => route.fulfill(response({ items: [item] })))
  const regeneration = Promise.withResolvers<void>()
  await page.route('**/api/content/generate', async route => {
    const body = route.request().postDataJSON()
    const content = body.previous
      ? { ...item, id: 'content-2', caption: body.brief }
      : item
    if (body.previous) await regeneration.promise
    await route.fulfill(response({ content }))
  })
  await page.route('**/api/content/content-2/status', route => route.fulfill(response({})))

  await page.setViewportSize({ width: 1600, height: 1433 })
  await page.goto('/content')
  await expect(page.getByRole('button', { name: 'Konten Kahf' })).toBeVisible()
  expect(await page.locator('.list-panel .table-wrap').evaluate(element => element.scrollWidth)).toBe(
    await page.locator('.list-panel .table-wrap').evaluate(element => element.clientWidth),
  )
  await page.getByRole('button', { name: 'Dibuat oleh Agent' }).click()
  await expect(page.getByText('Belum ada konten yang cocok.')).toBeVisible()
  await page.getByRole('link', { name: 'Buat Konten Baru' }).click()
  await expect(page.getByLabel('Pilih Produk')).toHaveValue('1')
  await page.getByLabel('Brief Konten').fill('Promosi Kahf')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page.getByText('Caption awal')).toBeVisible()
  const tweak = page.getByRole('heading', { name: /Tweak Konten/ })
  const preview = page.getByRole('heading', { name: 'Preview Konten' })
  expect((await tweak.boundingBox())?.y).toBe((await preview.boundingBox())?.y)

  await page.setViewportSize({ width: 390, height: 844 })
  expect((await preview.boundingBox())!.y).toBeGreaterThan((await tweak.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

  await page.getByLabel('Refine Brief').fill('Caption revisi')
  await expect(page.getByRole('button', { name: 'Lanjut ke Simpan' })).toBeDisabled()
  await page.getByRole('button', { name: 'Regenerate AI' }).click()
  const loading = page.getByRole('status').filter({ hasText: 'Regenerate gambar…' })
  try {
    await expect(loading).toBeVisible()
    await expect(loading.locator('img')).toHaveAttribute('src', '/pulse-wordmark.png')
    await expect(page.getByRole('img', { name: 'Konten Kahf, gambar 1' })).toBeVisible()
  } finally {
    regeneration.resolve()
  }
  await expect(page.getByText('Caption revisi', { exact: true })).toBeVisible()
  await expect(loading).toHaveCount(0)
  await page.getByRole('button', { name: 'Lanjut ke Simpan' }).click()
  const saved = page.waitForRequest(req => req.url().endsWith('/content/content-2/status'))
  await page.getByRole('button', { name: 'Simpan Konten' }).click()
  expect((await saved).postDataJSON()).toEqual({ status: 'DRAFT' })
  await expect(page).toHaveURL(/\/content$/)
})
