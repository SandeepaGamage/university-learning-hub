import { createContext } from 'react'
import type { TermHit } from './terms'

/** Glossary words to mark, by the lesson text they appear in. Empty outside lessons. */
export const TermsContext = createContext<Map<string, TermHit[]>>(new Map())
