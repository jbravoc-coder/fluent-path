/** Word timings use the same tolerances and ordering rules as the original reader. */
export type WordTiming = { index: number; start: number; end: number; [key: string]: unknown }

export function validateWordTimings(timings: unknown, duration: number, wordCount: number): WordTiming[] {
  if (!Array.isArray(timings)) return []
  const valid: WordTiming[] = []
  let lastIndex = -1, lastEnd = 0
  for (const mark of timings) {
    if (!mark || !Number.isInteger(mark.index) || mark.index <= lastIndex ||
      mark.index >= wordCount || !Number.isFinite(mark.start) ||
      !Number.isFinite(mark.end) || mark.start < 0 || mark.start + .001 < lastEnd ||
      mark.end <= mark.start || (duration > 0 && mark.end > duration + .05)) continue
    valid.push(mark)
    lastIndex = mark.index
    lastEnd = mark.end
  }
  return valid
}

export function activeWordAt(timings: WordTiming[], time: number): number {
  let lo = 0, hi = timings.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (timings[mid].start <= time) lo = mid + 1
    else hi = mid
  }
  const mark = timings[lo - 1]
  return mark && time < mark.end ? mark.index : -1
}

/** Keep the last spoken word highlighted during pauses between timestamps. */
export function wordAtOrBefore(timings: WordTiming[], time: number): number {
  let lo = 0, hi = timings.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (timings[mid].start <= time) lo = mid + 1
    else hi = mid
  }
  return timings[lo - 1]?.index ?? -1
}

/** Move only when the current line approaches a viewport edge. */
export function followScrollTop(scrollTop: number, height: number, wordTop: number, wordBottom: number): number | null {
  if (height <= 0) return null
  if (wordBottom > height * .8) return Math.max(0, scrollTop + wordBottom - height * .6)
  if (wordTop < height * .1) return Math.max(0, scrollTop + wordTop - height * .3)
  return null
}
