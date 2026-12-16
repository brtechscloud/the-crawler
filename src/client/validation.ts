import { config } from 'zod'

// Initialise before importing the shared schemas. The browser CSP disallows dynamic code generation.
config({ jitless: true })
