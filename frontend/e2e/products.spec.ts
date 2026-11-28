import { expect, test } from '@playwright/test'

test('Brand Profile supports pagination, search and editing', async ({ page }) => {
  const product = {
    id: '1', name: 'FIX PRODUK', productImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8ioAAAAASUVORK5CYII=',
    productImageName: 'product.png', baseImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8ioAAAAASUVORK5CYII=',
    baseImageName: 'style.png', description: 'Pembersih wajah', productType: 'Sabun',
    branding: 'Kahf', linkedAccounts: ['ig'],
  }
  const response = (data: object) => ({ json: { success: true, data } })
  await page.route('**/api/auth/me', route => route.fulfill(response({
    user: { id: 'admin', name: 'Pulse Admin', role: 'ADMIN', isActive: true },
  })))
  await page.route('**/api/auth/csrf', route => route.fulfill(response({ csrfToken: 'test' })))
  await page.route('**/api/products', route => route.fulfill(response({
    products: [product, ...Array.from({ length: 5 }, (_, i) => ({ ...product, id: String(i + 2), name: `Produk ${i + 2}` }))],
  })))
  await page.route('**/api/accounts', route => route.fulfill(response({ accounts: [{ id: 'ig', display_name: 'DUMMY IG', platform: 'instagram', status: 'active' }] })))
  await page.route('**/api/products/1', route => route.fulfill(response({ product })))
  await page.setViewportSize({ width: 1600, height: 1138 })
  await page.goto('/products')
  await expect(page.getByRole('columnheader', { name: 'Nama', exact: true })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(5)
  const panel = (await page.locator('.product-panel').boundingBox())!
  expect(panel.x).toBe(252)
  expect(Math.abs(panel.y - 207)).toBeLessThanOrEqual(4)
  expect(panel.width).toBe(1320)
  await page.getByRole('button', { name: 'Berikutnya' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('textbox', { name: 'Cari produk' }).fill('FIX')
  await page.getByRole('link', { name: 'FIX PRODUK' }).click()
  await expect(page.getByRole('heading', { name: 'Edit Brand Profile' })).toBeVisible()
  await expect(page.getByLabel('Nama Produk', { exact: true })).toHaveValue('FIX PRODUK')
  const basic = page.getByRole('heading', { name: 'Informasi Dasar' })
  const details = page.getByRole('heading', { name: 'Detail Produk' })
  expect((await basic.boundingBox())!.y).toBe((await details.boundingBox())!.y)
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await details.boundingBox())!.y).toBeGreaterThan((await basic.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByLabel('Nama Produk', { exact: true }).fill('Produk baru')
  const request = page.waitForRequest(req => req.url().endsWith('/api/products/1') && req.method() === 'PATCH')
  await page.getByRole('button', { name: 'Simpan Produk' }).click()
  expect((await request).postDataJSON()).toMatchObject({ name: 'Produk baru', linkedAccounts: ['ig'] })
  await expect(page).toHaveURL(/\/products$/)
})
