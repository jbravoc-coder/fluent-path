import { useState, type FormEvent } from 'react'
import { MoreHorizontal, Plus, X } from 'lucide-react'
import { usePomodoro } from '../pomodoro/store'
import { useTasks } from './store'
import '../practice/practice.css'
import './tasks.css'

export default function Tasks() {
  const { tasks, add, toggle, rename, remove } = useTasks()
  const history = usePomodoro(state => state.history)
  const selectedTaskId = usePomodoro(state => state.selectedTaskId)
  const selectTask = usePomodoro(state => state.selectTask)
  const sessionStarted = usePomodoro(state => state.sessionStarted)
  const deadline = usePomodoro(state => state.deadline)
  const [showForm, setShowForm] = useState(false)
  const [text, setText] = useState('')
  const [estimated, setEstimated] = useState('1')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [draftEstimate, setDraftEstimate] = useState('1')
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7))
  const days = Array.from({ length: 7 }, (_, offset) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    add(text, Number(estimated)); setText(''); setEstimated('1'); setShowForm(false)
  }
  return <main className="todo-page">
    <div className="todo-layout">
      <header className="todo-week" aria-label="This week's practice sessions">
        <div className="todo-month"><div><p>ENGLISH PRACTICE</p><h1>{today.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h1></div><span>This week</span></div>
        <div className="todo-days">{days.map(day => {
          const count = history.filter(item => new Date(item.completedAt).toDateString() === day.toDateString()).length
          const isToday = day.toDateString() === today.toDateString()
          return <div key={day.toISOString()} className={`todo-day${isToday ? ' todo-day--today' : ''}`} aria-current={isToday ? 'date' : undefined} aria-label={`${day.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}: ${count} completed focus ${count === 1 ? 'session' : 'sessions'}${isToday ? ', today' : ''}`}><span>{day.toLocaleDateString('en', { weekday: 'short' })}</span><strong>{day.getDate()}</strong><small>{count} {count === 1 ? 'session' : 'sessions'}</small></div>
        })}</div>
      </header>
      <section className="todo-sheet" aria-labelledby="todo-title">
        <div className="todo-sheet-handle" aria-hidden="true" />
        <div className="todo-heading"><div><h2 id="todo-title">To-Do Today</h2><p>All your practice tasks · {tasks.filter(task => task.done).length} of {tasks.length} completed</p></div><button className="todo-add" type="button" aria-expanded={showForm} onClick={() => setShowForm(!showForm)}>{showForm ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{showForm ? 'Close' : 'New task'}</button></div>
        {showForm && <form className="todo-form" onSubmit={submit}><label htmlFor="task-text">New practice task</label><input id="task-text" maxLength={240} value={text} onChange={event => setText(event.target.value)} placeholder="Read an article for ten minutes" autoFocus /><label htmlFor="task-estimate">Estimated focus sessions</label><input id="task-estimate" type="number" min="1" max="99" value={estimated} onChange={event => setEstimated(event.target.value)} /><button type="submit" disabled={!text.trim()}>Add task</button></form>}
        {tasks.length === 0 ? <p className="todo-empty">No tasks yet. Add a small English practice goal to get started.</p> : <ul className="todo-list">{tasks.map(task => {
          const sessions = history.filter(item => item.taskId === task.id).length
          return <li key={task.id} className={`todo-item${task.done ? ' todo-item--done' : ''}`}>
            {editing === task.id ? <form className="todo-form todo-edit" onSubmit={event => { event.preventDefault(); if (draft.trim()) { rename(task.id, draft, Number(draftEstimate)); setEditing(null) } }}><label htmlFor={`edit-${task.id}`}>Edit task</label><input id={`edit-${task.id}`} maxLength={240} value={draft} onChange={event => setDraft(event.target.value)} /><label htmlFor={`estimate-${task.id}`}>Estimated focus sessions</label><input id={`estimate-${task.id}`} type="number" min="1" max="99" value={draftEstimate} onChange={event => setDraftEstimate(event.target.value)} /><div className="todo-form-actions"><button type="submit" disabled={!draft.trim()}>Save</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></div></form> : <><div className="todo-task"><label><input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} /><span>{task.text}</span></label><small>{sessions} / {task.estimatedSessions ?? 1} focus {(task.estimatedSessions ?? 1) === 1 ? 'session' : 'sessions'}{selectedTaskId === task.id ? ' · Selected for timer' : ''}</small></div><details className="todo-menu"><summary aria-label={`Options for ${task.text}`}><MoreHorizontal size={20} aria-hidden="true" /></summary><div><button type="button" disabled={task.done || sessionStarted || deadline !== null} aria-pressed={selectedTaskId === task.id} onClick={() => selectTask(selectedTaskId === task.id ? null : task.id)}>{selectedTaskId === task.id ? 'Deselect for timer' : 'Select for timer'}</button><button type="button" onClick={() => { setEditing(task.id); setDraft(task.text); setDraftEstimate(String(task.estimatedSessions ?? 1)) }}>Edit task</button><button type="button" onClick={() => remove(task.id)}>Delete task</button></div></details></>}
          </li>
        })}</ul>}
        {(sessionStarted || deadline !== null) && <p className="todo-note">Finish or reset the current session before selecting another task.</p>}
      </section>
    </div>
  </main>
}
