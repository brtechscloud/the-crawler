import { modelInstructions, modelSchema } from '../shared/prompt'
import type { Locale } from '../shared/types'

export async function propose(ai: Env['AI'], text: string, language: Locale) {
  const result = await ai.run(
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    {
      messages: [
        { role: 'system', content: modelInstructions(language) },
        { role: 'user', content: text },
      ],
      temperature: 0,
      max_tokens: 512,
      response_format: { type: 'json_schema', json_schema: modelSchema() },
    },
    { signal: AbortSignal.timeout(12_000) },
  )
  return typeof result === 'object' && 'response' in result ? result.response : result
}
