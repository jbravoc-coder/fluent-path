import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type PracticeTask = { id: string; text: string; done: boolean; createdAt: string }
type TaskState = {
  tasks: PracticeTask[]
  add: (text: string) => void
  toggle: (id: string) => void
  rename: (id: string, text: string) => void
  remove: (id: string) => void
}
export const useTasks = create<TaskState>()(persist(set => ({
  tasks: [],
  add: text => { const value = text.trim(); if (value) set(state => ({ tasks: [{ id: crypto.randomUUID(), text: value, done: false, createdAt: new Date().toISOString() }, ...state.tasks] })) },
  toggle: id => set(state => ({ tasks: state.tasks.map(task => task.id === id ? { ...task, done: !task.done } : task) })),
  rename: (id, text) => { const value = text.trim(); if (value) set(state => ({ tasks: state.tasks.map(task => task.id === id ? { ...task, text: value } : task) })) },
  remove: id => set(state => ({ tasks: state.tasks.filter(task => task.id !== id) })),
}), { name: 'fluentpath.tasks.v1', partialize: ({ tasks }) => ({ tasks }) }))
