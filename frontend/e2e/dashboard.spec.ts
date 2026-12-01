import { expect, test } from '@playwright/test'

test('dashboard filters by month and year independently', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-24T02:00:00Z'))
  await page.route('**/api/auth/me', route => route.fulfill({ json: {
    success: true, data: { user: { id: 'admin', role: 'ADMIN', name: 'Admin', isActive: true } },
  } }))
  await page.route('**/api/agent-news', route => route.fulfill({ json: { success: true, data: { agents: [] } } }))
  await page.route('**/api/accounts', route => route.fulfill({ json: { success: true, data: { accounts: [] } } }))
  await page.route('**/api/content', route => route.fulfill({ json: {
    success: true, data: { items: [
      { id: 'current', title: 'Konten November', status: 'DRAFT', createdAt: '2026-11-24T02:00:00Z' },
      { id: 'past', title: 'Konten Januari', status: 'DRAFT', createdAt: '2025-01-24T02:00:00Z' },
    ] },
  } }))
  await page.goto('/dashboard')
  await expect(page.getByText('Konten November', { exact: true })).toBeVisible()
  const activity = page.getByRole('button', { name: 'Aktivitas Konten' })
  await activity.press('Enter')
  const detail = page.getByRole('dialog', { name: 'Aktivitas Konten' })
  await expect(detail.getByText('24 Nov', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail).toBeHidden()
  await expect(activity).toBeFocused()
  const bar = page.getByRole('button', { name: '2026-11-24, 1 konten' })
  await bar.click()
  await expect(detail.getByText('24 Nov 2026 · 1 konten · WIB')).toBeVisible()
  await expect(detail.getByRole('link', { name: 'Konten November' })).toHaveAttribute('href', '/content?detail=current')
  await page.keyboard.press('Escape')
  await expect(bar).toBeFocused()
  await page.getByRole('button', { name: '2026-11-23, 0 konten' }).press('Enter')
  await expect(detail.getByText('Tidak ada konten pada tanggal ini.')).toBeVisible()
  await detail.getByRole('button', { name: 'Tutup' }).click()
  await page.locator('.dash-channels .dash-caption').click()
  const channels = page.getByRole('dialog', { name: 'Ringkasan Omnichannel' })
  await expect(channels.getByText('Belum ada target publikasi tercatat.')).toBeVisible()
  await channels.getByRole('button', { name: 'Tutup' }).click()
  await expect(channels).toBeHidden()
  const month = page.getByLabel('Bulan', { exact: true })
  await month.click()
  await expect(month).toHaveCSS('appearance', 'base-select')
  await expect(page.locator('.dash-period select:open')).toHaveCount(1)
  await month.press('Escape')
  await expect(page.locator('.dash-period select:open')).toHaveCount(0)
  await page.getByLabel('Bulan', { exact: true }).selectOption({ label: 'Januari' })
  await expect(page.getByText('Konten November', { exact: true })).toHaveCount(0)
  await page.getByLabel('Tahun', { exact: true }).selectOption('2025')
  await expect(page.getByText('Konten Januari', { exact: true })).toBeVisible()
  await page.getByLabel('Bulan', { exact: true }).selectOption({ label: 'Semua waktu' })
  await expect(page.getByText('Konten November', { exact: true })).toBeVisible()
})
