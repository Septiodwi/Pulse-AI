import type { Pool } from 'mysql2/promise'
import { expect, it, vi } from 'vitest'
import { ContentGenerator } from '../src/content/generator.js'
import { MemoryStore } from '../src/store/memory-store.js'

it.each([1, 3])('grounds a %i-slide post in the profile and reference images', async (imageCount) => {
  const store = new MemoryStore()
  const product = await store.createProduct({
    name: 'FIX PRODUK', description: 'Kopi Pulse, kopi sangrai Toraja', productType: 'Minuman', branding: 'Hangat dan sederhana',
    productImage: 'data:image/png;base64,YQ==', baseImage: 'data:image/png;base64,Yg==',
    productImageName: 'product.png', baseImageName: 'style.png', linkedAccounts: [],
  })
  await store.updateSettings({
    ...await store.getSettings(), llmEnabled: true, llmBaseUrl: 'https://arusly.my.id/v1',
    llmModel: 'deepseek-v4-flash', llmImageModel: 'nano-banana-2-edit',
  })
  const completion = (content: string) => Response.json({ choices: [{ message: { content } }] })
  const slides = [
    { message: 'Cara seduh Kopi Pulse', transition: '', scene: 'Kemasan dan gelas' },
    { message: 'Tuang air hangat', transition: 'Mulai seduh dari gelas slide pembuka', scene: 'Air dituang' },
    { message: 'Sajikan kopi hangat', transition: 'Setelah dituang, kopi siap disajikan', scene: 'Kopi di meja' },
  ]
  const carousel = { topic: 'Seduh Kopi Pulse', takeaway: 'Kopi siap disajikan', visualIdentity: 'Cahaya hangat', slides }
  const fetcher = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(completion(JSON.stringify({
      title: 'Kopi Pulse', caption: 'Caption yang tidak dikirim ke renderer', visualDirection: 'Perlihatkan tekstur kopi', captionReason: 'Profil produk', imageReason: 'Gaya merek',
      ...(imageCount > 1 ? { carousel } : {}),
    })))
  for (let index = 0; index < imageCount; index++) {
    fetcher.mockResolvedValueOnce(completion(`https://cdn.example/slide-${index}.png`))
      .mockResolvedValueOnce(new Response(Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from(String(index))]), {
        headers: { 'content-type': index ? 'application/octet-stream' : 'image/png' },
      }))
  }
  vi.stubGlobal('fetch', fetcher)
  try {
    const generator = new ContentGenerator({ execute: vi.fn() } as unknown as Pool, store, '')
    const result = await generator.manual({ productId: product.id, brief: 'Topik kopi pagi', goal: 'BOFU_DEMO', imageCount, kind: 'Post Media Sosial', ratio: '1:1', style: 'Natural' })
    const [copy, image] = fetcher.mock.calls.slice(0, 2).map(([, init]) => JSON.parse(String(init?.body)))
    const formatPost = imageCount > 1 ? 'Carousel' : 'Single Post'
    const profile = { description: product.description, productType: product.productType, branding: product.branding }
    expect(JSON.parse(copy.messages[1].content)).toMatchObject({
      product: profile, formatPost, kind: 'Post Media Sosial', ratio: '1:1', style: 'Natural', goal: 'BOFU_DEMO',
    })
    expect(copy.messages[0].content).toContain('Deskripsi Produk dan Jenis Produk mengunci identitas serta fakta produk.')
    expect(image.model).toBe('nano-banana-2-edit')
    const [prompt, ...references] = image.messages[0].content
    expect(prompt.text).toContain(JSON.stringify(profile))
    expect(prompt.text).not.toContain(product.name)
    expect(copy.messages[1].content).not.toContain(product.name)
    expect(result.productName).toBe(product.name)
    expect(prompt.text).toContain(`Format: ${formatPost}. Jenis: Post Media Sosial. Rasio: 1:1. Gaya: Natural.`)
    expect(prompt.text).toContain('Edit gambar pertama sebagai kanvas')
    expect(prompt.text).toContain('"visualHook":"Kopi Pulse"')
    expect(prompt.text).not.toContain('Caption yang tidak dikirim ke renderer')
    expect(prompt.text).not.toContain('Topik kopi pagi')
    expect(copy.messages[0].content).toContain('harga, pesaing, dan pembanding')
    expect(copy.messages[0].content).toContain('pertanyaan edukatif')
    expect(references).toEqual([product.baseImage, product.productImage].map(url => ({ type: 'image_url', image_url: { url } })))
    const images = [result.image, ...result.additionalImages!]
    expect(images).toHaveLength(imageCount)
    for (let index = 1; index < imageCount; index++) {
      const request = JSON.parse(String(fetcher.mock.calls[1 + index * 2]?.[1]?.body))
      const [instruction, base, photo, ...extra] = request.messages[0].content
      expect([base.image_url.url, photo.image_url.url]).toEqual([product.baseImage, product.productImage])
      expect(instruction.text).toContain(slides[index]!.scene)
      expect(instruction.text).not.toContain(slides[index - 1]!.message)
      expect(instruction.text).not.toContain('"visualHook"')
      expect(extra).toEqual([])
    }
  } finally {
    vi.unstubAllGlobals()
  }
})

it('grounds automatic content in recommendations for the selected product', async () => {
  const store = new MemoryStore()
  const productId = '11111111-1111-4111-8111-111111111111'
  const executionId = '22222222-2222-4222-8222-222222222222'
  const agentId = '33333333-3333-4333-8333-333333333333'
  const signal = { agentId, executionId, recommendation: 'RECOMMENDED', matchedProductIds: [productId] }
  vi.spyOn(store, 'listAgentNewsContents').mockResolvedValue([
    { ...signal, id: 'low', analysisReason: 'Secondary insight', relevanceScore: 60 },
    { ...signal, id: 'high', analysisReason: 'Primary insight', relevanceScore: 95 },
    { ...signal, id: 'other', analysisReason: 'Different product', relevanceScore: 99, matchedProductIds: ['other-product'] },
  ] as Awaited<ReturnType<MemoryStore['listAgentNewsContents']>>)
  await store.updateSettings({
    ...await store.getSettings(), llmEnabled: true, llmBaseUrl: 'https://arusly.my.id/v1',
    llmModel: 'deepseek-v4-flash', llmImageModel: 'nano-banana-2-edit',
  })
  const product = await store.createProduct({
    name: 'Kopi Pulse', description: 'Kopi Toraja', productType: 'Minuman', branding: 'Hangat',
    productImage: 'data:image/png;base64,YQ==', baseImage: 'data:image/png;base64,Yg==',
    productImageName: 'product.png', baseImageName: 'style.png', linkedAccounts: [],
  })
  vi.spyOn(store, 'findProductById').mockResolvedValue(product)
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetcher)
  try {
    const pool = { execute: vi.fn().mockResolvedValue([[]]) } as unknown as Pool
    const generator = new ContentGenerator(pool, store, '')
    const agent = { id: agentId, description: 'Cari ide kopi praktis', productIds: [productId] } as Parameters<typeof generator.fromExecution>[0]
    await expect(generator.fromExecution(agent, executionId)).rejects.toMatchObject({ status: 502 })
    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))
    const context = JSON.parse(payload.messages[1].content)
    expect(context.brief).toBe('Cari ide kopi praktis')
    expect(context.signals.map((item: { id: string }) => item.id)).toEqual(['high', 'low'])
    expect(payload.messages[0].content).toContain('Jadikan insight tersebut dasar hook, caption dan adegan.')
  } finally {
    vi.unstubAllGlobals()
  }
})

it('rejects a text-only image model before generating a Brand Profile post', async () => {
  const store = new MemoryStore()
  const product = await store.createProduct({
    name: 'Kopi Pulse', description: 'Kopi Toraja', productType: 'Minuman', branding: 'Hangat',
    productImage: 'data:image/png;base64,YQ==', baseImage: 'data:image/png;base64,Yg==',
    productImageName: 'product.png', baseImageName: 'style.png', linkedAccounts: [],
  })
  await store.updateSettings({
    ...await store.getSettings(), llmEnabled: true, llmBaseUrl: 'https://arusly.my.id/v1',
    llmModel: 'deepseek-v4-flash', llmImageModel: 'recraft-v4.1-flash',
  })
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetcher)
  try {
    const generator = new ContentGenerator({ execute: vi.fn() } as unknown as Pool, store, '')
    await expect(generator.manual({
      productId: product.id, brief: 'Kopi pagi', imageCount: 1, kind: 'Post Media Sosial', ratio: '1:1', style: 'Natural',
    })).rejects.toMatchObject({ status: 422, message: expect.stringContaining('Base Img Style') })
    expect(fetcher).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})

it.each([401, 422])('reports concept generation rejection HTTP %i', async (status) => {
  const store = new MemoryStore()
  const product = await store.createProduct({
    name: 'Kopi Pulse', description: 'Kopi Toraja', productType: 'Minuman', branding: 'Hangat',
    productImage: 'data:image/png;base64,YQ==', baseImage: 'data:image/png;base64,Yg==',
    productImageName: 'product.png', baseImageName: 'style.png', linkedAccounts: [],
  })
  await store.updateSettings({
    ...await store.getSettings(), llmEnabled: true, llmBaseUrl: 'https://arusly.my.id/v1',
    llmModel: 'deepseek-v4-flash', llmImageModel: 'nano-banana-2-edit',
  })
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }))
  vi.stubGlobal('fetch', fetcher)
  try {
    const generator = new ContentGenerator({ execute: vi.fn() } as unknown as Pool, store, '')
    await expect(generator.manual({
      productId: product.id, brief: 'Kopi pagi', imageCount: 1, kind: 'Post Media Sosial', ratio: '1:1', style: 'Natural',
    })).rejects.toMatchObject({ status: 502, message: expect.stringContaining(`HTTP ${status}`) })
    expect(fetcher).toHaveBeenCalledTimes(status === 422 ? 2 : 1)
    if (status === 422) {
      expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toHaveProperty('response_format')
      expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).not.toHaveProperty('response_format')
    }
  } finally {
    vi.unstubAllGlobals()
  }
})
