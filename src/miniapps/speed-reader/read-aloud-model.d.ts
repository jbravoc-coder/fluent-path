export type TranscribedWord = { word: string; start: number; end: number }
export type OriginalWord = { text: string; start: number; end: number; key: string }
export type ReadAloudReport = {
  orig: OriginalWord[]; said: unknown[]; pairs: number[][]; status: string[]; saidAs: string[];
  insertedBefore: Map<number, string[]>; pauseBefore: Map<number, number>;
  firstO: number; lastO: number; matched: number; attempted: number; total: number;
  accuracy: number; wpm: number; duration: number; transcript: string;
  substitutions: { expected: string; heard: string }[]; omissions: string[]; insertions: string[];
  fillers: number; repeats: number; hesitations: number
}
export function compare(passage: string, words: TranscribedWord[], fraction: number): ReadAloudReport | null
