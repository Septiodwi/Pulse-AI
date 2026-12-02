import { afterEach, expect, it, vi } from 'vitest'
import { testLlmConnection } from '../src/llm/connection.js'

afterEach(() => vi.unstubAllGlobals())

it('uses the Arusly pricing catalog to verify an image model', async () => {
  const fetcher = vi.fn(async () => Response.json({ data: [{ model_name: 'deepseek-v4-flash' }, { model_name: 'nano-banana-2-edit' }] }))
  vi.stubGlobal('fetch', fetcher)

  await expect(testLlmConnection({
    baseUrl: 'https://arusly.my.id/v1',
    apiKey: 'test-key',
    model: 'deepseek-v4-flash',
    imageModel: 'nano-banana-2-edit',
  })).resolves.toEqual({ modelAvailable: true, imageModelAvailable: true })

  expect(fetcher).toHaveBeenCalledWith('https://arusly.my.id/api/pricing', expect.objectContaining({
    headers: { authorization: 'Bearer test-key' },
  }))
})
