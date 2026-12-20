// Comparison algorithm ported independently from the original read-aloud feature.
const FILLERS = new Set(['um', 'uh', 'er', 'erm', 'ah', 'hmm', 'mm', 'uhm']);
  const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
  const keyOf = w => w.toLocaleLowerCase('en').replace(/[’']/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '');

  function originalTokens(text) {
    return [...text.matchAll(WORD_RE)].map(m => ({ text: m[0], start: m.index, end: m.index + m[0].length, key: keyOf(m[0]) }));
  }
  function spokenTokens(words) {
    const out = [];
    for (const w of words) {
      const parts = String(w.word || '').match(WORD_RE) || [];
      for (const part of parts) out.push({ text: part, key: keyOf(part), start: Number(w.start), end: Number(w.end) });
    }
    return out;
  }

  // Longest common subsequence between a window of the passage and what was said.
  function alignTokens(orig, said, from, to) {
    const a = orig.slice(from, to), b = said;
    const rows = a.length + 1, cols = b.length + 1;
    if (rows * cols > 30000000) throw new Error('this recording is too long to compare at once; read a shorter part');
    const table = new Uint16Array(rows * cols);
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        table[i * cols + j] = a[i].key === b[j].key ? 1 + table[(i + 1) * cols + j + 1] : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
      }
    }
    const pairs = [];
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
      if (a[i].key === b[j].key) { pairs.push([from + i, j]); i++; j++; }
      else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++;
      else j++;
    }
    return pairs;
  }

  function compare(passage, words, fraction) {
    const orig = originalTokens(passage);
    const said = spokenTokens(words).filter(t => Number.isFinite(t.start) && Number.isFinite(t.end));
    if (!said.length) return null;
    const guess = Math.round(fraction * orig.length);
    const from = Math.max(0, guess - 60);
    const to = Math.min(orig.length, from + 60 + Math.ceil(said.length * 1.6) + 80);
    const pairs = alignTokens(orig, said, from, to);
    if (!pairs.length) return { orig, said, pairs, matched: 0 };
    const firstO = pairs[0][0], lastO = pairs[pairs.length - 1][0];
    const firstS = pairs[0][1], lastS = pairs[pairs.length - 1][1];
    const status = new Array(orig.length).fill('out');
    const saidAs = new Array(orig.length);
    const insertedBefore = new Map(); // orig index -> inserted spoken words
    const pauseBefore = new Map();    // orig index -> seconds
    const substitutions = [], omissions = [], insertions = [];
    let fillers = 0, repeats = 0;
    for (let k = 0; k < pairs.length; k++) {
      const [oi, si] = pairs[k];
      status[oi] = 'ok';
      if (k === pairs.length - 1) break;
      const [no, ns] = pairs[k + 1];
      const gapO = []; for (let x = oi + 1; x < no; x++) gapO.push(x);
      const gapS = []; for (let y = si + 1; y < ns; y++) gapS.push(y);
      const subs = Math.min(gapO.length, gapS.length);
      for (let n = 0; n < subs; n++) {
        status[gapO[n]] = 'sub'; saidAs[gapO[n]] = said[gapS[n]].text;
        substitutions.push({ expected: orig[gapO[n]].text, heard: said[gapS[n]].text });
      }
      for (let n = subs; n < gapO.length; n++) { status[gapO[n]] = 'omit'; omissions.push(orig[gapO[n]].text); }
      for (let n = subs; n < gapS.length; n++) {
        const t = said[gapS[n]];
        if (FILLERS.has(t.key)) fillers++;
        else if (t.key === said[gapS[n] - 1]?.key || t.key === said[gapS[n] + 1]?.key) repeats++;
        else insertions.push(t.text);
        const list = insertedBefore.get(no) || [];
        list.push(t.text); insertedBefore.set(no, list);
      }
    }
    // Hesitations: long silences inside the read part (longer allowance after punctuation).
    const origFor = new Map(pairs.map(([o, s]) => [s, o]));
    let hesitations = 0;
    for (let s = firstS + 1; s <= lastS; s++) {
      const gap = said[s].start - said[s - 1].end;
      if (gap < 1) continue;
      const prevO = origFor.get(s - 1);
      const afterPunct = prevO !== undefined && /^[^\p{L}\p{N}]*[.,;:!?…]/u.test(passage.slice(orig[prevO].end, orig[prevO].end + 3));
      if (afterPunct && gap < 2.5) continue;
      let target = origFor.get(s);
      if (target === undefined) { for (let x = s; x <= lastS && target === undefined; x++) target = origFor.get(x); }
      if (target !== undefined) { pauseBefore.set(target, gap); hesitations++; }
    }
    const attempted = lastO - firstO + 1;
    const duration = Math.max(0.5, said[lastS].end - said[firstS].start);
    const spoken = lastS - firstS + 1;
    return {
      orig, said, pairs, status, saidAs, insertedBefore, pauseBefore, firstO, lastO,
      matched: pairs.length, attempted, total: orig.length,
      accuracy: Math.round(pairs.length / attempted * 100),
      wpm: Math.round(spoken / (duration / 60)), duration,
      substitutions, omissions, insertions, fillers, repeats, hesitations,
      transcript: said.slice(firstS, lastS + 1).map(t => t.text).join(' ')
    };
  }

export { compare };
