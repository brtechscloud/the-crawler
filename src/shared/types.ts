import type { McpClient, McpKeys } from './mcp'

export type Locale = 'en' | 'ro'
export type FieldType = 'text' | 'longtext' | 'number' | 'currency' | 'date' | 'boolean' | 'url' | 'enum'
export type Value = string | number | boolean | null
export interface Field {
  key: string
  label: string
  type: FieldType
  hint: string
  visible: boolean
  required: boolean
  format: string
  options: string[]
}
export interface Filter {
  key: string
  op: 'contains' | 'excludes' | 'eq' | 'gte' | 'lte'
  value: string
}
export interface JobInput {
  name: string
  topic: string
  instructions: string
  language: Locale
  urls: string[]
  fields: Field[]
  filters: Filter[]
  template: string
  templateType: 'markdown' | 'text'
  intervalMinutes: number
  scheduleRuns?: number
  resultLimit?: number
  newestFirst?: boolean
  enabled: boolean
}
export interface Job extends JobInput {
  id: string
  archived: boolean
  createdAt: number
  nextRun: number | null
  scheduleRemaining?: number
  demoSample?: boolean
}
export interface Candidate {
  url: string
  values: Record<string, Value>
}
export interface Listing extends Candidate {
  id: string
  jobId: string
  firstSeen: number
  lastSeen: number
}
export type RunStatus = 'queued' | 'running' | 'success' | 'partial' | 'failed'
export interface Run {
  id: string
  jobId: string
  trigger: 'manual' | 'scheduled'
  status: RunStatus
  startedAt: number
  finishedAt: number | null
  added: number
  updated: number
  found: number
  pages: number
  error: string | null
}
export interface RunItem extends Candidate {
  kind: 'new' | 'updated' | 'unchanged'
}
export interface RunDetails {
  fields: Field[]
  items: RunItem[]
  sources?: (SourceSummary & { url?: string })[]
}
export interface Snapshot {
  mcpKeys?: McpKeys
  jobs: Job[]
  listings: Listing[]
  runs: Run[]
  searchEnabled: boolean
  mode: 'demo' | 'mock' | 'live'
}
export interface PromptPreview {
  job: JobInput
  ready: boolean
  source: 'rules' | 'device' | 'cloud'
  warnings?: string[]
}
export interface Commands {
  previewPrompt(text: string, language: Locale): Promise<PromptPreview>
  createPausedJob(input: JobInput): Promise<{ created: boolean }>
  setMcpKey?(client: McpClient, digest: string | null): Promise<number | null>
  saveJob(input: JobInput, id?: string): Promise<void>
  archiveJob(id: string, archived: boolean): Promise<void>
  setSchedule(id: string, enabled: boolean, intervalMinutes: number): Promise<void>
  runNow(id: string): Promise<string>
  runDetails(id: string): Promise<RunDetails>
}
export interface SourceSummary {
  origin: string
  count: number
  error: string | null
}
export interface CrawlResult {
  sources?: SourceSummary[]
  items: Candidate[]
  pages: number
  error: string | null
}
