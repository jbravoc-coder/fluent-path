// Match recognized words to the original text without inventing missing timestamps.
export function alignWords(text, chunks) {
  const normalize = s => s.normalize('NFKC').toLocaleLowerCase('en').replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}']/gu,'').replace(/^'+|'+$/g,'');
  const reference = Array.from(text.matchAll(/\S+/gu), m => normalize(m[0]));
  const spoken = chunks.filter(c => c && Array.isArray(c.timestamp) && Number.isFinite(c.timestamp[0]) && Number.isFinite(c.timestamp[1]) && c.timestamp[1] > c.timestamp[0] && normalize(c.text || ''));
  const heard = spoken.map(c => normalize(c.text));
  const rows = reference.length + 1, cols = heard.length + 1;
  if ((rows * cols) > 12000000) throw new Error('This recording is too long to align on this device.');
  const matrix = new Uint32Array(rows * cols);
  for (let i = reference.length - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      matrix[i * cols + j] = reference[i] && reference[i] === heard[j]
        ? 1 + matrix[(i + 1) * cols + j + 1]
        : Math.max(matrix[(i + 1) * cols + j], matrix[i * cols + j + 1]);
    }
  }
  const marks = []; let i = 0, j = 0, end = 0;
  while (i < reference.length && j < heard.length) {
    if (reference[i] && reference[i] === heard[j]) {
      const start = Math.max(0, spoken[j].timestamp[0]);
      const stop = spoken[j].timestamp[1];
      if (start + 0.001 >= end && stop > start) { marks.push({ index: i, start, end: stop }); end = stop; }
      i++; j++;
    } else if (matrix[(i + 1) * cols + j] >= matrix[i * cols + j + 1]) i++;
    else j++;
  }
  return { marks, count: reference.filter(Boolean).length };
}
