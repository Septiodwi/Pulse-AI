import { expect, test } from '@playwright/test'

test('management users supports page size, filters, and row details', async ({ page }) => {
  const users = Array.from({ length: 6 }, (_, index) => ({
    id: String(index),
    name: index === 0 ? 'Pulse Admin' : `Pengguna ${index}`,
    email: `user${index}@example.test`,
    role: index === 0 ? 'ADMIN' : 'USER',
    isActive: index < 5,
    createdAt: `2026-11-2${8 - index}T00:00:00.000Z`,
  }))
  await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: { user: users[0] } } }))
  await page.route('**/api/users', route => route.fulfill({ json: { success: true, data: { users } } }))
  await page.goto('/users')

  await expect(page.getByRole('link', { name: 'Management User' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('row')).toHaveCount(6)
  await page.getByRole('button', { name: 'Halaman berikutnya' }).click()
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByRole('combobox', { name: 'Jumlah per halaman' }).selectOption('10')
  await expect(page.getByRole('row')).toHaveCount(7)
  await page.getByRole('combobox', { name: 'Filter status' }).selectOption('inactive')
  await page.getByRole('button', { name: 'Lihat detail Pengguna 5' }).click()
  await expect(page.getByRole('heading', { name: 'Detail Pengguna' })).toBeVisible()
  await page.getByRole('button', { name: 'Tambah Pengguna' }).click()
  await expect(page.getByRole('dialog', { name: 'Tambah Pengguna' })).toBeVisible()
})
