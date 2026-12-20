import { useState, type FormEvent } from 'react'
import { usePomodoro } from '../pomodoro/store'
import { useTasks } from './store'
import '../practice/practice.css'

export default function Tasks() {
  const { tasks, add, toggle, rename, remove } = useTasks()
  const history = usePomodoro(state => state.history)
  const selectedTaskId = usePomodoro(state => state.selectedTaskId)
  const selectTask = usePomodoro(state => state.selectTask)
  const sessionStarted = usePomodoro(state => state.sessionStarted)
  const deadline = usePomodoro(state => state.deadline)
  const [text, setText] = useState('')
  const [estimated, setEstimated] = useState('1')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [draftEstimate, setDraftEstimate] = useState('1')
  const submit = (event: FormEvent) => { event.preventDefault(); if (!text.trim()) return; add(text, Number(estimated)); setText(''); setEstimated('1') }
  return <main className="practice-page"><header><p className="practice-kicker">ENGLISH PRACTICE</p><h1>Practice tasks</h1><p>Plan your reading, listening, speaking, and vocabulary practice. Select a task before starting a focus session.</p></header><section className="practice-card"><form onSubmit={submit}><label htmlFor="task-text">New practice task</label><input id="task-text" maxLength={240} value={text} onChange={event => setText(event.target.value)} placeholder="Read an article for ten minutes" /><label htmlFor="task-estimate">Estimated focus sessions</label><input id="task-estimate" type="number" min="1" max="99" value={estimated} onChange={event => setEstimated(event.target.value)} /><button type="submit" disabled={!text.trim()}>Add task</button></form><p>{tasks.filter(task => task.done).length} of {tasks.length} completed · Saved on this device</p>{tasks.length === 0 ? <p>No tasks yet. Add a small practice goal to get started.</p> : <ul className="task-list">{tasks.map(task => {
    const sessions = history.filter(item => item.taskId === task.id).length
    return <li key={task.id} className={`task-row${task.done ? ' task-row--done' : ''}`}>{editing === task.id ? <form className="task-edit" onSubmit={event => { event.preventDefault(); if (draft.trim()) { rename(task.id, draft, Number(draftEstimate)); setEditing(null) } }}><label htmlFor={`edit-${task.id}`}>Edit task</label><input id={`edit-${task.id}`} maxLength={240} value={draft} onChange={event => setDraft(event.target.value)} /><label htmlFor={`estimate-${task.id}`}>Estimated focus sessions</label><input id={`estimate-${task.id}`} type="number" min="1" max="99" value={draftEstimate} onChange={event => setDraftEstimate(event.target.value)} /><div className="practice-actions"><button type="submit" disabled={!draft.trim()}>Save</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div></form> : <><div className="task-content"><label><input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} /><span>{task.text}</span></label><small>{sessions} / {task.estimatedSessions ?? 1} focus sessions</small></div><button type="button" disabled={task.done || sessionStarted || deadline !== null} aria-pressed={selectedTaskId === task.id} onClick={() => selectTask(task.id)}>{selectedTaskId === task.id ? 'Selected' : 'Select'}</button><button type="button" aria-label={`Edit ${task.text}`} onClick={() => { setEditing(task.id); setDraft(task.text); setDraftEstimate(String(task.estimatedSessions ?? 1)) }}>Edit</button><button type="button" aria-label={`Delete ${task.text}`} onClick={() => remove(task.id)}>Delete</button></>}</li>
  })}</ul>}{(sessionStarted || deadline !== null) && <p>Finish or reset the current session before selecting another task.</p>}</section></main>
}
