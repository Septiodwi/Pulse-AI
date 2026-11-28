import { expect, test } from '@playwright/test'

test('accounts displays each platform logo and filters the paginated list', async ({ page }) => {
  const platforms = ['instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'x', 'telegram', 'discord', 'pinterest', 'threads']
  const accounts = platforms.map((platform, index) => ({
    id: platform, platform, username: `user-${platform}`, display_name: platform,
    connected_at: `2026-11-${20 + index}T01:00:00Z`, status: index ? 'active' : 'expired',
  }))
  await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: { user: { id: 'admin', name: 'Pulse Admin', role: 'ADMIN' } } } }))
  await page.route('**/api/accounts', route => route.fulfill({ json: { success: true, data: { accounts } } }))
  await page.goto('/accounts')
  await expect(page.getByRole('row')).toHaveCount(6)
  await page.getByRole('button', { name: 'Halaman berikutnya' }).click()
  await expect(page.getByRole('row', { name: /user-instagram/ })).toBeVisible()
  await page.getByRole('combobox', { name: 'Jumlah per halaman' }).selectOption('10')
  for (const platform of platforms) {
    const logo = page.locator(`img[src="/platforms/${platform}.svg"]`)
    await expect(logo).toBeVisible()
    await expect.poll(() => logo.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await page.getByRole('searchbox', { name: 'Cari username' }).fill('user-instagram')
  await expect(page.getByRole('row', { name: /user-instagram/ })).toBeVisible()
  await page.getByRole('button', { name: 'Detail user-instagram' }).click()
  await expect(page.getByRole('dialog', { name: 'Detail akun' })).toContainText('Kedaluwarsa')
})
