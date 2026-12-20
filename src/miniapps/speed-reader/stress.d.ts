export type StressWord = { index: number; original: string; candidate?: string; issue: string; marked: string }
export type Inspection = { problem?: string; matched?: number; total?: number; words?: StressWord[] }
export function stressMarkProblem(original: string, marked: unknown): string
export function normalizeStressMarks(text: string): string
export function pickMarkedText(result: unknown): string | undefined
export function transferStressMark(original: string, candidate: string): string
export function inspectStressPassage(source: string, marked: unknown): Inspection
export function looseWord(word: string): string
