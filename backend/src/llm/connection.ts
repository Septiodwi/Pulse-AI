import { providerFetch } from '../security/provider-fetch.js'

export function usesArusly(baseUrl: string) {
  return new URL(baseUrl).origin === 'https://arusly.my.id'
}

export function supportsAruslyImageReferences(model: string) {
  return model === 'nano-banana' || model.endsWith('-edit')
}

export interface LlmConnectionInput {
  baseUrl: string
  apiKey: string | null
  model: string
  imageModel?: string
}

export interface LlmConnectionResult {
  modelAvailable: boolean
  imageModelAvailable?: boolean
}

export type LlmConnectionTest = (
  input: LlmConnectionInput,
) => Promise<LlmConnectionResult>

export const testLlmConnection: LlmConnectionTest = async ({ baseUrl, apiKey, model, imageModel }) => {
  const origin = new URL(baseUrl).origin
  const arusly = usesArusly(baseUrl)
  const response = await providerFetch(arusly ? `${origin}/api/pricing` : `${baseUrl.replace(/\/+$/, '')}/models`, {
    ...(apiKey ? { headers: { authorization: `Bearer ${apiKey}` } } : {}),
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`LLM returned HTTP ${response.status}`)

  const body = (await response.json()) as { data?: Array<{ id?: string; model_name?: string }> }
  return {
    modelAvailable: body.data?.some(item => (arusly ? item.model_name : item.id) === model) ?? false,
    ...(imageModel ? {
      imageModelAvailable: body.data?.some(item => arusly
        ? item.model_name === imageModel && supportsAruslyImageReferences(imageModel)
        : item.id === imageModel) ?? false,
    } : {}),
  }
}
