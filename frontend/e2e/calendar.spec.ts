import { expect, test } from '@playwright/test'

test('calendar displays a scheduled post in WIB and filters it by status', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-24T02:00:00Z'))
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    success: true, data: { user: { id: 'admin', role: 'ADMIN', name: 'Admin', isActive: true } },
  } }))
  await page.route('**/api/content/calendar?*', route => route.fulfill({ json: {
    success: true, data: { items: [{
      id: 'sample', title: 'Konten uji', caption: 'Caption uji', createdAt: '2026-11-23T08:00:00Z', productId: 'product', productName: 'Produk uji',
      at: '2026-11-24T03:15:00Z', status: 'scheduled', platforms: ['INSTAGRAM'], confirmed: true, scheduled: true,
    }] },
  } }))
  await page.route('**/api/content/sample/calendar-images', route => route.fulfill({
    json: { success: true, data: { images: ['/platforms/instagram.svg'] } },
  }))
  await page.goto('/calendar')
  await expect(page.getByRole('heading', { name: 'Content Plan' })).toBeVisible()
  await expect(page.getByLabel('Selasa, 24 November', { exact: true })).toContainText('Konten uji')
  await page.getByRole('button', { name: 'Harian', exact: true }).click()
  await expect(page.getByText('Konten uji', { exact: true })).toBeVisible()
  await expect(page.getByText(/10[.:]15/).first()).toBeVisible()
  await page.getByRole('button', { name: /Konten uji/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Selasa, 24 November 2026' })
  await expect(dialog.getByText('1', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Waktu Dibuat')).toBeVisible()
  await expect(dialog.getByText(/Senin, 23 November 2026/)).toBeVisible()
  await expect(dialog.getByText('Dijadwalkan')).toBeVisible()
  await expect(dialog.getByRole('img', { name: /Konten uji/ })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await dialog.locator('.schedule-scroll').evaluate(element =>
    element.scrollHeight > element.clientHeight && element.scrollWidth === element.clientWidth,
  )).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.getByLabel('Status', { exact: true }).selectOption('published')
  await expect(page.getByText('Tidak ada konten yang cocok dengan filter.')).toBeVisible()
})
