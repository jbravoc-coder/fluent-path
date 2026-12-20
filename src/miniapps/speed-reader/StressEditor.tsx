import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'

type Model = { plain: string; marks: [number, number][] }
function normalize(marks: [number, number][]): [number, number][] {
  const merged: [number, number][] = []
  for (const [start, end] of [...marks].filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}
function readModel(root: Node, collapse = false): Model {
  const model: Model = { plain: '', marks: [] }
  const addBreak = (n: number) => {
    if (!model.plain) return
    const have = /\n*$/.exec(model.plain)?.[0].length || 0
    if (have < n) model.plain += '\n'.repeat(n - have)
  }
  const walk = (node: Node, bold: boolean, pre: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = (node.nodeValue || '').replace(/\u00a0/g, ' ')
      if (collapse && !pre) text = text.replace(/\s+/g, ' ')
      const start = model.plain.length; model.plain += text
      if (bold && text) model.marks.push([start, model.plain.length])
      return
    }
    if (node instanceof HTMLElement) {
      if (['SCRIPT', 'STYLE'].includes(node.tagName)) return
      if (node.tagName === 'BR') { model.plain += '\n'; return }
      if (/^(P|H[1-6]|BLOCKQUOTE|PRE)$/.test(node.tagName)) addBreak(2)
      else if (/^(DIV|LI|TR)$/.test(node.tagName)) addBreak(1)
      const weight = node.style.fontWeight
      bold ||= node.tagName === 'B' || node.tagName === 'STRONG' || weight === 'bold' || weight === 'bolder' || Number(weight) >= 600
      pre ||= node.tagName === 'PRE'
    } else if (node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
    node.childNodes.forEach(child => walk(child, bold, pre))
  }
  walk(root, false, false)
  model.marks = normalize(model.marks)
  return model
}
function toMarkdown({ plain, marks }: Model): string {
  let result = '', last = 0
  for (const [start, end] of normalize(marks)) {
    for (const match of plain.slice(start, end).matchAll(/\S+/g)) {
      const offset = start + match.index
      result += `${plain.slice(last, offset)}**${match[0]}**`
      last = offset + match[0].length
    }
  }
  return result + plain.slice(last)
}
function parseMarkdown(text: string): Model {
  const model: Model = { plain: '', marks: [] }, expression = /\*\*(.+?)\*\*/gs
  let last = 0, match: RegExpExecArray | null
  while ((match = expression.exec(text))) {
    model.plain += text.slice(last, match.index)
    const start = model.plain.length; model.plain += match[1]; model.marks.push([start, model.plain.length]); last = expression.lastIndex
  }
  model.plain += text.slice(last); return model
}
function render(root: HTMLElement, { plain, marks }: Model) {
  const fragment = document.createDocumentFragment(); let last = 0
  for (const [start, end] of normalize(marks)) {
    fragment.append(document.createTextNode(plain.slice(last, start)))
    const strong = document.createElement('strong'); strong.textContent = plain.slice(start, end); fragment.append(strong); last = end
  }
  fragment.append(document.createTextNode(plain.slice(last)))
  if (plain.endsWith('\n')) fragment.append(document.createElement('br'))
  root.replaceChildren(fragment)
}

export function StressEditor({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const editor = useRef<HTMLDivElement>(null), lastValue = useRef<string | undefined>(undefined), savedRange = useRef<Range | null>(null)
  const [message, setMessage] = useState('')
  useEffect(() => { if (editor.current && value !== lastValue.current) { render(editor.current, parseMarkdown(value)); lastValue.current = value } }, [value])
  const update = () => {
    if (!editor.current) return
    const model = readModel(editor.current), plain = model.plain.replace(/\s+$/, '')
    const next = toMarkdown({ plain, marks: model.marks.map(([start, end]) => [start, Math.min(end, plain.length)]) })
    lastValue.current = next; onChange(next)
  }
  const rememberSelection = () => { const selection = window.getSelection(); if (selection?.rangeCount && editor.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) savedRange.current = selection.getRangeAt(0).cloneRange() }
  useEffect(() => { document.addEventListener('selectionchange', rememberSelection); return () => document.removeEventListener('selectionchange', rememberSelection) }, [])
  const currentRange = (): [number, number] | null => {
    const root = editor.current, selection = window.getSelection()
    if (!root || !selection) return null
    const live = selection.rangeCount && root.contains(selection.getRangeAt(0).commonAncestorContainer) ? selection.getRangeAt(0) : null
    const range = live || (savedRange.current && root.contains(savedRange.current.commonAncestorContainer) ? savedRange.current : null)
    if (!range) return null
    const offsetAt = (node: Node, offset: number) => { const part = document.createRange(); part.setStart(root, 0); part.setEnd(node, offset); return readModel(part.cloneContents()).plain.length }
    return [offsetAt(range.startContainer, range.startOffset), offsetAt(range.endContainer, range.endOffset)]
  }
  const apply = (model: Model, start: number, end: number) => {
    const root = editor.current
    if (!root) return
    render(root, model); root.focus()
    const pointAt = (offset: number): [Node, number] => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let seen = 0, node: Node | null
      while ((node = walker.nextNode())) { const length = node.textContent?.length || 0; if (seen + length >= offset) return [node, offset - seen]; seen += length }
      return [root, root.childNodes.length]
    }
    const range = document.createRange(), selection = window.getSelection()
    range.setStart(...pointAt(start)); range.setEnd(...pointAt(end)); selection?.removeAllRanges(); selection?.addRange(range); rememberSelection(); update()
  }
  const mark = () => {
    const range = currentRange()
    if (!range || !editor.current) { editor.current?.focus(); setMessage('First select the strong syllable of a word.'); return }
    const model = readModel(editor.current), plain = model.plain
    let [start, end] = range
    while (start < end && /\s/.test(plain[start])) start++
    while (end > start && /\s/.test(plain[end - 1])) end--
    const hit = model.marks.findIndex(([a, b]) => a <= start && end <= b)
    if (hit >= 0) { model.marks.splice(hit, 1); apply(model, start, end); setMessage('Stress removed.'); return }
    if (start === end) { setMessage('First select the strong syllable of a word.'); return }
    if (/\s/.test(plain.slice(start, end))) { setMessage('Select part of one word only.'); return }
    let wordStart = start, wordEnd = end
    while (wordStart > 0 && !/\s/.test(plain[wordStart - 1])) wordStart--
    while (wordEnd < plain.length && !/\s/.test(plain[wordEnd])) wordEnd++
    model.marks = model.marks.filter(([a, b]) => b <= wordStart || a >= wordEnd)
    model.marks.push([start, end]); apply(model, start, end); setMessage('')
  }
  const paste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!editor.current) return
    const html = event.clipboardData.getData('text/html')
    const markdown = html ? toMarkdown(readModel(new DOMParser().parseFromString(html, 'text/html').body, true)).replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
    if (!markdown) return
    const pasted = parseMarkdown(markdown), current = readModel(editor.current), [start, end] = currentRange() || [current.plain.length, current.plain.length], delta = pasted.plain.length - (end - start)
    const marks: [number, number][] = []
    for (const [a, b] of current.marks) {
      if (b <= start) marks.push([a, b]); else if (a >= end) marks.push([a + delta, b + delta]); else { if (a < start) marks.push([a, start]); if (b > end) marks.push([end + delta, b + delta]) }
    }
    for (const [a, b] of pasted.marks) marks.push([a + start, b + start])
    const offset = start + pasted.plain.length
    apply({ plain: current.plain.slice(0, start) + pasted.plain + current.plain.slice(end), marks }, offset, offset)
  }
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    if (event.key.toLowerCase() === 'b') { event.preventDefault(); rememberSelection(); mark() }
    else if (['i', 'u'].includes(event.key.toLowerCase())) event.preventDefault()
  }
  return <div className="sr-editor-box"><div role="toolbar" aria-label="Passage formatting"><button type="button" onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()} onClick={mark}><strong>B</strong> Stress</button><span role="status">{message}</span></div><div ref={editor} className="sr-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label="Text" aria-multiline="true" onInput={update} onKeyDown={keyDown} onKeyUp={rememberSelection} onMouseUp={rememberSelection} onTouchEnd={rememberSelection} onPaste={paste} onDrop={event => event.preventDefault()} spellCheck={false} /></div>
}
