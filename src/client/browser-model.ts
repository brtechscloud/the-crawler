import { modelInstructions, modelSchema } from '../shared/prompt'
import type { Locale } from '../shared/types'

type TextInput = { type: 'text'; languages: Locale[] }
type Languages = { expectedInputs: TextInput[]; expectedOutputs: TextInput[] }

interface PromptApi {
  availability(options: Languages): Promise<string>
  create(
    options: Languages & {
      signal: AbortSignal
      initialPrompts: { role: 'system'; content: string }[]
    },
  ): Promise<{
    prompt(text: string, options: { signal: AbortSignal; responseConstraint: object }): Promise<string>
    destroy(): void
  }>
}

export async function browserModel(text: string, language: Locale): Promise<unknown> {
  const model = (globalThis as { LanguageModel?: PromptApi }).LanguageModel
  if (!model?.availability || !model.create) return null

  const options: Languages = {
    expectedInputs: [{ type: 'text', languages: language === 'en' ? ['en'] : ['en', language] }],
    expectedOutputs: [{ type: 'text', languages: [language] }],
  }
  // Creating a session in the "downloadable" state would start a model download.
  if ((await model.availability(options)) !== 'available') return null

  const signal = AbortSignal.timeout(8_000)
  const session = await model.create({
    ...options,
    signal,
    initialPrompts: [{ role: 'system', content: modelInstructions(language) }],
  })
  try {
    return await session.prompt(text, { signal, responseConstraint: modelSchema() })
  } finally {
    session.destroy()
  }
}
