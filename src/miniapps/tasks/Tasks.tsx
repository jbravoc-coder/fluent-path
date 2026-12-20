import { useState, type FormEvent } from 'react'
import { useTasks } from './store'
import '../practice/practice.css'

export default function Tasks() {
  const { tasks, add, toggle, rename, remove } = useTasks()
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const submit = (event: FormEvent) => { event.preventDefault(); if (!text.trim()) return; add(text); setText('') }
  return <main className="practice-page"><header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Practice tasks</h1><p>Plan the reading, listening, speaking, and vocabulary practice you want to complete.</p></header><section className="practice-card"><form onSubmit={submit}><label htmlFor="task-text">New practice task</label><input id="task-text" maxLength={240} value={text} onChange={event => setText(event.target.value)} placeholder="Read an article for ten minutes" /><button type="submit" disabled={!text.trim()}>Add task</button></form><p>{tasks.filter(task => task.done).length} of {tasks.length} completed · Saved on this device</p>{tasks.length === 0 ? <p>No tasks yet. Add a small practice goal to get started.</p> : <ul className="task-list">{tasks.map(task => <li key={task.id} className={`task-row${task.done ? ' task-row--done' : ''}`}>{editing === task.id ? <form className="task-edit" onSubmit={event => { event.preventDefault(); if (draft.trim()) { rename(task.id, draft); setEditing(null) } }}><label htmlFor={`edit-${task.id}`}>Edit task</label><input id={`edit-${task.id}`} maxLength={240} value={draft} onChange={event => setDraft(event.target.value)} /><div className="practice-actions"><button type="submit" disabled={!draft.trim()}>Save</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div></form> : <><label><input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} /><span>{task.text}</span></label><button type="button" aria-label={`Edit ${task.text}`} onClick={() => { setEditing(task.id); setDraft(task.text) }}>Edit</button><button type="button" aria-label={`Delete ${task.text}`} onClick={() => remove(task.id)}>Delete</button></>}</li>)}</ul>}</section></main>
}
