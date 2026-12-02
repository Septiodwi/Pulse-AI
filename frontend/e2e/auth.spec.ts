import { expect, test } from '@playwright/test'

test('public landing presents product benefits and links to login', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const apiRequests: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url())
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kelola Bisnis Lebih Mudah & Cepat')
  const benefits = page.getByRole('list', { name: 'Manfaat Pulse' })
  await expect(benefits.getByRole('listitem')).toHaveCount(3)
  await expect(benefits).toContainText('Ide Konten Lebih Cepat')
  await expect(page.getByText(/Apify|Tebar|Status backend Pulse/)).toHaveCount(0)
  expect(apiRequests).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.getByRole('link', { name: 'Mulai Sekarang', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByLabel('Email')).toBeVisible()
})

test('desktop renders the dashboard preview as HTML and keeps navigation interactive', async ({ page }) => {
  await page.setViewportSize({ width: 935, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Aktivitas Konten' })).toBeVisible()
  await expect(page.locator('#demo .bars > li')).toHaveCount(7)
  await expect(page.locator('img[src*="pulse-landing-reference"]')).toHaveCount(0)

  for (const name of ['Produk', 'Harga', 'Kontak']) {
    const trigger = page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('button', { name, exact: true })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Coming Soon' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(name)
    await expect(dialog).toHaveCSS('animation-name', /coming-soon/)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Harga', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Tutup' }).click()
  await page.getByRole('link', { name: 'Lihat Demo' }).click()
  await expect(page).toHaveURL(/#demo$/)
  await expect(page.locator('#demo')).toBeInViewport()
  await page.getByRole('main').getByRole('link', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
})

test('the dashboard requires login', async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401 }))

  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByLabel('Email')).toBeVisible()
})

test('login opens the protected dashboard', async ({ page }) => {
  await page.route('**/api/auth/csrf', async (route) => {
    await route.fulfill({ json: { success: true, data: { csrfToken: 'test-token' } } })
  })
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      json: {
        success: true,
        data: {
          user: {
            id: 'admin-id',
            name: 'Pulse Admin',
            email: 'admin@pulse.local',
            role: 'ADMIN',
            isActive: true,
          },
        },
      },
    })
  })
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      json: {
        success: true,
        data: {
          user: {
            id: 'admin-id',
            name: 'Pulse Admin',
            email: 'admin@pulse.local',
            role: 'ADMIN',
            isActive: true,
          },
        },
      },
    })
  })

  await page.setViewportSize({ width: 1075, height: 900 })
  await page.goto('/login')
  await page.getByLabel('Email').fill('admin@pulse.local')
  await page.getByLabel('Password', { exact: true }).fill('StrongPass123!')
  await page.getByRole('button', { name: 'Masuk' }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'Pulse' })).toBeVisible()
  const logout = header.getByRole('button', { name: 'Keluar' })
  await expect(logout).toBeHidden()
  await header.getByText('Pulse Admin', { exact: true }).click()
  await expect(logout).toBeVisible()
  const activity = page.getByRole('heading', { name: 'Aktivitas Konten' })
  const omnichannel = page.getByRole('heading', { name: 'Ringkasan Omnichannel' })
  const calendar = page.getByRole('heading', { name: 'Kalender Publikasi' })
  const agent = page.getByRole('heading', { name: 'Status AI Agent' })
  expect((await omnichannel.boundingBox())!.x).toBeGreaterThan((await activity.boundingBox())!.x)
  expect((await agent.boundingBox())!.y).toBeGreaterThan((await activity.boundingBox())!.y)
  expect((await agent.boundingBox())!.x).toBeGreaterThan((await calendar.boundingBox())!.x)
  const calendarMonth = page.locator('#kalender-publikasi .dash-month [aria-live="polite"]')
  const currentMonth = await calendarMonth.textContent()
  await page.getByRole('button', { name: 'Bulan berikutnya' }).click()
  await expect(calendarMonth).not.toHaveText(currentMonth!)
  await expect(logout).toBeHidden()
  await header.getByText('Pulse Admin', { exact: true }).click()
  await expect(header.getByRole('link', { name: 'Management Account' })).toHaveAttribute('href', '/profile')
  await page.keyboard.press('Escape')
  await expect(logout).toBeHidden()
  await page.route('**/api/auth/logout', route => route.fulfill({ status: 204 }))
  await header.getByText('Pulse Admin', { exact: true }).click()
  await logout.click()
  await expect(page).toHaveURL(/\/login$/)
})

test('login fits a narrow viewport and the password can be revealed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Selamat datang kembali' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeInViewport()
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Tampilkan password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
})

test('password recovery opens the admin WhatsApp chat and returns to login', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 910 })
  await page.goto('/login')
  const illustration = page.getByRole('img', { name: /Kelola Bisnis/ })
  await expect.poll(() => illustration.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(850)
  await page.getByRole('link', { name: 'Lupa password?' }).click()
  await expect(page).toHaveURL(/\/forgot-password$/)
  await expect(page.getByRole('heading', { name: 'Lupa password?' })).toBeVisible()
  const contact = page.getByRole('link', { name: 'Hubungi admin' })
  const url = new URL((await contact.getAttribute('href'))!)
  expect(url.origin + url.pathname).toBe('https://wa.me/6288213496432')
  expect(url.searchParams.get('text')).toBe('Halo Admin Pulse, saya lupa password dan ingin memulihkan akses akun.')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Lupa password?' })).toBeVisible()
  await page.getByRole('link', { name: 'Kembali ke login' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeVisible()
})

test('admin can configure content prompts and test all integrations', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      json: {
        success: true,
        data: {
          user: {
            id: 'admin-id',
            name: 'Pulse Admin',
            email: 'admin@pulse.local',
            role: 'ADMIN',
            isActive: true,
          },
        },
      },
    })
  })
  await page.route('**/api/auth/csrf', async (route) => {
    await route.fulfill({ json: { success: true, data: { csrfToken: 'test-token' } } })
  })
  const defaults = { concept: 'Prompt konsep bawaan', image: 'Prompt gambar {{ratio}}' }
  let prompts = { ...defaults }
  await page.route('**/api/settings', async (route) => {
    if (route.request().method() === 'PUT') prompts = route.request().postDataJSON().contentPrompts

    await route.fulfill({
      json: {
        success: true,
        data: {
          settings: {
            appName: 'Pulse',
            timezone: 'Asia/Jakarta',
            defaultLanguage: 'id',
            contentPrompts: { ...prompts, defaults },
            llm: {
              enabled: true,
              baseUrl: 'https://llm.example/v1',
              model: 'gpt-test',
              imageModel: 'recraft-v4.1-flash',
              apiKeyConfigured: true,
            },
            tebar: {
              enabled: true,
              baseUrl: 'https://api.tebar.app/v1',
              profile: '',
              apiKeyConfigured: true,
            },
            apify: {
              enabled: true,
              baseUrl: 'https://api.apify.com/v2',
              apiTokenConfigured: true,
            },
          },
        },
      },
    })
  })
  await page.route('**/api/settings/llm/test', async (route) => {
    await route.fulfill({
      json: { success: true, data: { connected: true, modelAvailable: true } },
    })
  })
  await page.route('**/api/settings/tebar/test', async (route) => {
    await route.fulfill({ json: { success: true, data: { connected: true } } })
  })
  await page.route('**/api/settings/apify/test', async (route) => {
    await route.fulfill({ json: { success: true, data: { connected: true } } })
  })

  await page.goto('/settings')
  await expect(page.getByLabel('Prompt konsep dan caption')).toHaveValue(defaults.concept)
  await page.getByLabel('Prompt konsep dan caption').fill('Caption khusus')
  await page.getByRole('button', { name: 'Simpan Pengaturan' }).click()
  await expect(page.getByRole('status')).toContainText('berhasil disimpan')
  await page.reload()
  await expect(page.getByLabel('Prompt konsep dan caption')).toHaveValue('Caption khusus')
  await page.getByRole('button', { name: 'Kembalikan prompt bawaan' }).click()
  await expect(page.getByLabel('Prompt konsep dan caption')).toHaveValue(defaults.concept)
  await expect(page.getByLabel('LLM Base URL')).toHaveValue('https://llm.example/v1')
  await page.getByLabel('LLM API key').fill('new-secret-key')
  await expect(page.getByLabel('Model teks', { exact: true })).toHaveValue('gpt-test')
  await page.getByRole('button', { name: 'Tes koneksi LLM' }).click()
  await expect(page.getByRole('status')).toContainText('Koneksi LLM berhasil')

  await expect(page.getByLabel('Tebar Base URL')).toHaveValue('https://api.tebar.app/v1')
  await page.getByRole('button', { name: 'Tes koneksi Tebar' }).click()
  await expect(page.getByRole('status')).toContainText('Koneksi Tebar berhasil')

  await expect(page.getByLabel('Apify Base URL')).toHaveValue('https://api.apify.com/v2')
  await page.getByRole('button', { name: 'Tes koneksi Apify' }).click()
  await expect(page.getByRole('status')).toContainText('Koneksi Apify berhasil')
  const orbit = page.locator('.orbit-badge').first()
  const eyes = page.locator('.robot-visor span')
  await expect(orbit).toHaveCSS('animation-name', /^robot-orbit/)
  await expect(eyes.first()).toHaveCSS('animation-name', /^robot-look/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(orbit).toHaveCSS('animation-name', 'none')
  await expect(eyes.first()).toHaveCSS('animation-name', 'none')
  await page.setViewportSize({ width: 1900, height: 1000 })
  const panel = (await page.locator('.integration-illustration').boundingBox())!
  const robot = (await page.locator('.integration-robot').boundingBox())!
  const antenna = (await page.locator('.robot-antenna').boundingBox())!
  expect(robot.height).toBeLessThan(panel.height / 2)
  expect(antenna.y - panel.y).toBeGreaterThan(20)
})

test('failed connection test shows a red error popup', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      json: {
        success: true,
        data: { user: { id: 'admin-id', name: 'Admin Pulse', email: 'admin@pulse.local', role: 'ADMIN', isActive: true } },
      },
    })
  })
  await page.route('**/api/auth/csrf', async (route) => {
    await route.fulfill({ json: { success: true, data: { csrfToken: 'test-token' } } })
  })
  await page.route('**/api/settings', async (route) => {
    await route.fulfill({
      json: {
        success: true,
        data: {
          settings: {
            appName: 'Pulse', timezone: 'Asia/Jakarta', defaultLanguage: 'id',
            agent: { enabled: true, intervalValue: 6, intervalUnit: 'hours', activeDays: [1, 2, 3, 4, 5], startTime: '08:00', endTime: '22:00' },
            llm: { enabled: true, baseUrl: 'https://llm.example/v1', model: 'gpt-test', imageModel: 'recraft-v4.1-flash', apiKeyConfigured: true },
            tebar: { enabled: true, baseUrl: 'https://api.tebar.app/v1', profile: '', apiKeyConfigured: true },
            apify: { enabled: true, baseUrl: 'https://api.apify.com/v2', apiTokenConfigured: true },
          },
        },
      },
    })
  })
  await page.route('**/api/settings/tebar/test', async (route) => {
    await route.fulfill({ status: 502, json: { success: false, error: { message: 'Koneksi Tebar gagal' } } })
  })

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Tes koneksi Tebar' }).click()

  const popup = page.getByRole('alert')
  await expect(popup).toContainText('Koneksi Tebar gagal')
  await expect(popup).toHaveClass(/toast-error/)
})

test('admin can browse and create a product profile', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({ json: { success: true, data: { user: { id: 'admin-id', name: 'Admin Pulse', email: 'admin@pulse.local', role: 'ADMIN', isActive: true } } } })
  })
  await page.route('**/api/auth/csrf', async (route) => {
    await route.fulfill({ json: { success: true, data: { csrfToken: 'test-token' } } })
  })
  await page.route('**/api/accounts', (route) => route.fulfill({ json: { success: true, data: { accounts: [
    { id: 'ig-1', platform: 'instagram', username: 'official', display_name: 'Instagram Official', connected_at: '2026-11-23T01:00:00Z', status: 'active' },
    { id: 'tt-1', platform: 'tiktok', username: 'shop', display_name: 'TikTok Shop', connected_at: '2026-11-23T01:00:00Z', status: 'active' },
    { id: 'yt-1', platform: 'youtube', username: null, display_name: 'YouTube Lama', connected_at: '2026-11-23T01:00:00Z', status: 'expired' },
  ] } } }))
  await page.goto('/accounts')
  await expect(page.getByRole('heading', { name: 'Social Media Account' })).toBeVisible()
  await expect(page.getByRole('row', { name: /YouTube Lama/ })).toContainText('Kedaluwarsa')
  await page.route('**/api/products', async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      expect(body.linkedAccounts).toEqual(['ig-1', 'tt-1'])
      await route.fulfill({ status: 201, json: { success: true, data: { product: { id: 'product-2', ...body, createdAt: '', updatedAt: '' } } } })
      return
    }
    await route.fulfill({ json: { success: true, data: { products: [{ id: 'product-1', name: 'GlowSkin Serum', productImage: 'data:image/png;base64,AA==', productImageName: 'serum.png', baseImage: 'data:image/png;base64,AA==', baseImageName: 'base.png', description: 'Serum wajah yang membantu mencerahkan kulit.', productType: 'Perawatan wajah', branding: 'Brand modern dan terpercaya.', linkedAccounts: ['Instagram Official'], createdAt: '', updatedAt: '' }] } } })
  })

  await page.goto('/products')
  await expect(page.getByRole('heading', { name: 'Brand Profile' })).toBeVisible()
  await expect(page.getByText('GlowSkin Serum')).toBeVisible()
  await page.getByRole('link', { name: 'Tambah Produk' }).click()

  await page.getByLabel('Nama Produk').fill('FreshMint Body Wash')
  const image = { name: 'product.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a94AAAAASUVORK5CYII=', 'base64') }
  await page.getByLabel('Gambar Produk').setInputFiles(image)
  await page.getByLabel('Base Image Style').setInputFiles({ ...image, name: 'base.png' })
  await page.getByLabel('Deskripsi Produk').fill('Sabun mandi dengan aroma mint yang segar dan lembut.')
  await page.getByLabel('Jenis Produk').fill('Perawatan tubuh')
  await page.getByLabel('Branding Produk').fill('X')
  await page.getByRole('button', { name: 'Pilih linked akun' }).click()
  await page.getByRole('checkbox', { name: /Instagram Official/ }).check()
  await page.getByRole('checkbox', { name: /TikTok Shop/ }).check()
  await expect(page.getByRole('checkbox', { name: /YouTube Lama/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Lepas Instagram Official' })).toBeVisible()
  await page.getByRole('heading', { name: 'Detail Produk' }).click()
  await expect(page.getByRole('button', { name: 'Pilih linked akun' })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('group', { name: 'Daftar linked akun' })).toBeHidden()
  await page.getByRole('button', { name: 'Simpan Produk' }).click()
  await expect(page).toHaveURL(/\/products$/)
})
