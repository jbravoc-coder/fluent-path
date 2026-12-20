// Pure stress-validation functions migrated from the original reader.
import { tokenize } from './reader-model'

function stressMarkProblem(original, marked) {
  if (typeof marked !== 'string') return 'the model returned no word';
  const spans = [...marked.matchAll(/\*\*([^*]+)\*\*/g)];
  if (marked.replace(/\*\*([^*]+)\*\*/g, '$1') !== original) return 'the word changed';
  if (spans.length > 1) return 'more than one syllable is marked';
  if (!spans.length) return '';
  const stressed = spans[0][1];
  if (!/^[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*$/u.test(stressed)) {
    return 'the mark contains characters outside the syllable';
  }
  const letters = text => text.replace(/[^\p{L}\p{M}]/gu, '');
  return letters(stressed) === letters(original) ? 'the whole word is bold' : '';
}

// Same length as the input, so marks found on a normalized word map back by offset.
const looseWord = word => word.replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—‒−]/g, '-').toLocaleLowerCase('en');
// Models mark stress in many ways; turn the common ones into **syllable**.
function normalizeStressMarks(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/<(b|strong)>([^<]+)<\/\1>/gi, '**$2**')
    .replace(/__([^_\s]+)__/g, '**$1**')
    .replace(/(^|[^*])\*([^*\s]+)\*(?!\*)/g, '$1**$2**');
}
// The model's text field may come under another name.
function pickMarkedText(result) {
  if (typeof result?.marked_text === 'string') return result.marked_text;
  if (result && typeof result === 'object') return Object.values(result).find(value => typeof value === 'string');
  return undefined;
}
// Put the model's stress mark on the original spelling when only quotes, dashes or case differ.
// Without ** marks, a single run of capitals inside a lowercase word (deVELopment) is the mark.
function transferStressMark(original, candidate) {
  const span = /\*\*([^*]+)\*\*/.exec(candidate);
  if (!span) {
    const plainCandidate = candidate.replace(/\*/g, '');
    if (plainCandidate.length !== original.length) return original;
    let start = -1, end = -1;
    for (let i = 0; i < original.length; i++) {
      const o = original[i], c = plainCandidate[i];
      const raised = o !== o.toLocaleUpperCase('en') && c === c.toLocaleUpperCase('en') && c !== c.toLocaleLowerCase('en');
      if (!raised) continue;
      if (start < 0) start = i; else if (i !== end) return original;
      end = i + 1;
    }
    return start < 0 ? original : `${original.slice(0, start)}**${original.slice(start, end)}**${original.slice(end)}`;
  }
  if (candidate.replace(/\*\*([^*]+)\*\*/g, '$1').length !== original.length) return candidate;
  const start = span.index, end = start + span[1].length;
  return `${original.slice(0, start)}**${original.slice(start, end)}**${original.slice(end)}`;
}

// Align the model's words with the original passage instead of demanding an exact copy:
// words the model kept get its marks; changed or missing words stay as they were.
function inspectStressPassage(source, marked) {
  if (typeof marked !== 'string') return { problem: 'the model returned no marked passage' };
  marked = normalizeStressMarks(marked);
  const originalWords = tokenize(source);
  const markedWords = tokenize(marked);
  const plain = word => word.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*/g, '');
  const a = originalWords.map(looseWord), b = markedWords.map(word => looseWord(plain(word)));
  const rows = a.length + 1, cols = b.length + 1;
  if (rows * cols > 12000000) return { problem: 'the passage is too long to check' };
  const table = new Uint32Array(rows * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * cols + j] = a[i] === b[j] ? 1 + table[(i + 1) * cols + j + 1] : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const candidates = new Array(a.length);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { candidates[i] = markedWords[j]; i++; j++; }
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++;
    else j++;
  }
  const matched = candidates.filter(Boolean).length;
  if (!matched) return { problem: 'none of the words matched the passage' };
  return {
    matched,
    total: originalWords.length,
    words: originalWords.map((original, index) => {
      const candidate = candidates[index] === undefined ? undefined : transferStressMark(original, candidates[index]);
      const issue = candidate === undefined ? 'the model changed or skipped this word' : stressMarkProblem(original, candidate);
      return { index, original, candidate, issue, marked: issue ? original : candidate };
    })
  };
}

export { stressMarkProblem, normalizeStressMarks, pickMarkedText, transferStressMark, inspectStressPassage, looseWord }
