// Parse incomplete model replies using the original reader’s recovery rules.
function parseGeneratedReading(content) {
  const start = content.indexOf('{'), end = content.lastIndexOf('}');
  if (start < 0) return null;
  const raw = end > start ? content.slice(start, end + 1) : content.slice(start);
  try { return JSON.parse(raw); } catch {}
  let fixed = '', inString = false, escaped = false;
  for (const ch of raw) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      else if (ch === '\n') { fixed += '\\n'; continue; }
      else if (ch === '\r') continue;
      else if (ch === '\t') { fixed += '\\t'; continue; }
    } else if (ch === '"') inString = true;
    fixed += ch;
  }
  try { return JSON.parse(fixed); } catch {}
  const field = name => {
    const match = new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\[\\s\\S])*)"`).exec(raw);
    if (!match) return undefined;
    try { return JSON.parse(`"${match[1].replace(/\r?\n/g, '\\n')}"`); } catch { return match[1]; }
  };
  // A reply cut off mid-text still yields the text written so far.
  const cut = /"text"\s*:\s*"([\s\S]*)$/.exec(raw);
  const text = field('text') ?? (cut ? cut[1].replace(/"\s*}?\s*$/, '').replace(/\\n/g, '\n').replace(/\\"/g, '"') : undefined);
  return text ? { title: field('title'), text } : null;
}
export { parseGeneratedReading }
