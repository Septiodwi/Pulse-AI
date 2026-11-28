import { expect, test } from '@playwright/test'

test('profile tabs preserve account editing and validate password confirmation', async ({ page }) => {
  const user = { id: 'admin', name: 'Pulse Admin', email: 'admin@example.com', role: 'ADMIN', isActive: true }
  const response = (data: object) => ({ json: { success: true, data } })
  await page.route('**/api/auth/csrf', route => route.fulfill(response({ csrfToken: 'test' })))
  await page.route('**/api/auth/me', route => route.fulfill(response({ user })))
  await page.route('**/api/profile', route => {
    const updated = route.request().method() === 'PATCH' ? route.request().postDataJSON() : {}
    return route.fulfill(response({ user: { ...user, ...updated } }))
  })
  await page.route('**/api/profile/password', route => route.fulfill({ status: 204 }))
  await page.setViewportSize({ width: 1600, height: 1138 })
  await page.goto('/profile')
  const summary = page.getByRole('complementary', { name: 'Ringkasan akun' })
  const details = page.getByRole('heading', { name: 'Informasi Akun' })
  await expect(details).toBeVisible()
  await expect(page.locator('.app-topbar .dashboard-user')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const summaryBounds = (await summary.boundingBox())!
  expect(Math.abs(summaryBounds.x - 252)).toBeLessThanOrEqual(2)
  const detailsBounds = (await details.boundingBox())!
  expect(detailsBounds.x).toBeGreaterThan(summaryBounds.x + summaryBounds.width)
  expect(detailsBounds.y).toBeGreaterThan(summaryBounds.y)
  const firstField = (await page.getByLabel(/Nama Lengkap/).boundingBox())!
  expect(firstField.y).toBeGreaterThan(detailsBounds.y + detailsBounds.height)
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await details.boundingBox())!.y).toBeGreaterThan((await summary.boundingBox())!.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByLabel(/Nama Lengkap/).fill('Pulse Editor')
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click()
  await expect(page.getByRole('heading', { name: 'Pulse Editor' })).toBeVisible()
  await page.getByRole('button', { name: 'Tim & Akses' }).click()
  await expect(page.getByText('Modul yang dapat diakses')).toBeVisible()
  await page.getByRole('button', { name: 'Keamanan' }).click()
  await expect(page.getByRole('heading', { name: 'Sesi Aktif' })).toBeVisible()
  await page.getByLabel('Password Saat Ini', { exact: true }).fill('CurrentPassword1')
  await page.getByLabel('Password Baru', { exact: true }).fill('NewPassword123')
  await page.getByLabel('Konfirmasi Password Baru', { exact: true }).fill('MismatchPassword123')
  await page.getByRole('button', { name: 'Perbarui Password' }).click()
  await expect(page.getByRole('alert')).toHaveText('Konfirmasi password tidak cocok')
  await page.getByLabel('Konfirmasi Password Baru', { exact: true }).fill('NewPassword123')
  const request = page.waitForRequest(req => req.url().endsWith('/api/profile/password') && req.method() === 'PUT')
  await page.getByRole('button', { name: 'Perbarui Password' }).click()
  expect((await request).postDataJSON()).toEqual({ currentPassword: 'CurrentPassword1', newPassword: 'NewPassword123' })
  await expect(page).toHaveURL(/\/login$/)
})
