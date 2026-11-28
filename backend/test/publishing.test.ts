import type { Pool } from 'mysql2/promise'
import { expect, it, vi } from 'vitest'
import { ContentGenerator } from '../src/content/generator.js'
import { encryptSecret } from '../src/security/encrypted-secret.js'
import { MemoryStore } from '../src/store/memory-store.js'

it('retries an ambiguous Tebar response with the same idempotency key and payload', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const key = Buffer.alloc(32).toString('base64')
  const store = new MemoryStore()
  await store.updateSettings({
    ...await store.getSettings(), tebarEnabled: true, tebarBaseUrl: 'https://tebar.example',
    tebarApiKeyEncrypted: encryptSecret('test', key),
  })
  const row = {
    status: 'REVIEW', signal_key: null, payload: {
      caption: 'Scheduled post', history: [],
      publication: { mediaIds: [id], profile: id, accounts: [id], scheduledAt: null, postId: undefined },
    },
  }
  const connection = {
    release: vi.fn(),
    execute: vi.fn(async (sql: string, args?: string[]) => {
      if (sql.includes('GET_LOCK')) return [[{ acquired: 1 }]]
      if (sql.startsWith('SELECT status')) return [[row]]
      if (sql.startsWith('UPDATE')) {
        row.payload.publication = JSON.parse(args![0]!)
        row.status = 'APPROVED'
      }
      return [[]]
    }),
  }
  const fetcher = vi.fn<typeof fetch>()
    .mockRejectedValueOnce(new Error('Response lost'))
    .mockResolvedValueOnce(Response.json({ id, status: 'published' }))
  vi.stubGlobal('fetch', fetcher)
  try {
    const generator = new ContentGenerator({ getConnection: async () => connection } as unknown as Pool, store, key)
    await expect(generator.approve(id)).rejects.toMatchObject({ status: 502 })
    await generator.approve(id)
    await generator.approve(id)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ headers: { 'idempotency-key': `pulse-${id}` } })
    expect(fetcher.mock.calls[1]?.[1]?.body).toEqual(fetcher.mock.calls[0]?.[1]?.body)
    expect(fetcher.mock.calls[1]?.[1]?.headers).toEqual(fetcher.mock.calls[0]?.[1]?.headers)
    expect(row.status).toBe('APPROVED')
    expect(connection.release).toHaveBeenCalledTimes(3)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('scopes publication reads to permitted social accounts', async () => {
  const publication = { postId: 'post', accounts: ['account-a', 'account-b'], scheduledAt: null, status: 'published', profile: 'profile' }
  const payload = { id: 'content', publication, image: 'image', createdAt: '2026-11-29T00:00:00Z' }
  const row = { status: 'APPROVED', payload, signal_key: null }
  const pool = {
    query: vi.fn(async (sql: string) => sql.includes('JSON_EXTRACT')
      ? [[{ id: payload.id, at: payload.createdAt, publication }]]
      : [[row]]),
    execute: vi.fn(async () => [[row]]),
  }
  const generator = new ContentGenerator(pool as unknown as Pool, new MemoryStore(), Buffer.alloc(32).toString('base64'))
  expect(await generator.list(['other'])).toEqual([])
  expect(await generator.list(['account-a'])).toMatchObject([{ publication: { accounts: ['account-a'] } }])
  const range = ['2026-11-28T00:00:00Z', '2026-11-30T00:00:00Z'] as const
  expect(await generator.calendar(...range, [])).toEqual([])
  expect(await generator.calendar(...range, ['account-a'])).toHaveLength(1)
  await expect(generator.calendarImages(payload.id, ['other'])).rejects.toMatchObject({ status: 404 })
  await expect(generator.calendarImages(payload.id, ['account-a'])).resolves.toEqual(['image'])
  await expect(generator.comments(payload.id, undefined, false, ['account-a'])).rejects.toMatchObject({ status: 404 })
})
