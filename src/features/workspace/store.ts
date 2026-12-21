import { create } from 'zustand'
import { appById } from '../../data/catalog'
import { useLibrary } from '../../state/library'

type Bounds = { x: number; y: number; width: number; height: number }
export type WorkspaceWindow = Bounds & { id: string; z: number; minimized: boolean; maximized: boolean }
type Viewport = { width: number; height: number }
type WorkspaceState = {
  windows: WorkspaceWindow[]
  open: (id: string) => void
  focus: (id: string) => void
  minimize: (id: string) => void
  minimizeAll: () => void
  close: (id: string) => void
  maximize: (id: string) => void
  move: (id: string, x: number, y: number) => void
  resize: (id: string, width: number, height: number) => void
  fit: () => void
}
const viewport = (): Viewport => {
  const layer = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.window-layer')
  return { width: layer?.clientWidth || window.innerWidth, height: layer?.clientHeight || Math.max(1, window.innerHeight - 64) }
}
const constrain = (bounds: Bounds, area: Viewport): Bounds => {
  const width = Math.min(Math.max(300, bounds.width), area.width)
  const height = Math.min(Math.max(240, bounds.height), area.height)
  return { x: Math.min(Math.max(0, bounds.x), Math.max(0, area.width - width)), y: Math.min(Math.max(0, bounds.y), Math.max(0, area.height - height)), width, height }
}
const topZ = (windows: WorkspaceWindow[]) => Math.max(0, ...windows.map(item => item.z)) + 1
export const useWorkspace = create<WorkspaceState>((set, get) => ({
  windows: [],
  open: id => {
    if (!appById(id)) return
    const existing = get().windows.find(item => item.id === id)
    if (existing) { get().focus(id); return }
    const area = viewport(), offset = (get().windows.length % 5) * 35
    const bounds = constrain({ x: 35 + offset, y: 24 + offset, width: Math.min(850, area.width - 70), height: Math.min(720, area.height - 48) }, area)
    set(state => ({ windows: [...state.windows, { id, ...bounds, z: topZ(state.windows), minimized: false, maximized: area.width < 600 }] }))
    useLibrary.getState().markOpened(id)
  },
  focus: id => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, minimized: false, z: topZ(state.windows) } : item) })),
  minimize: id => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, minimized: true } : item) })),
  minimizeAll: () => set(state => ({ windows: state.windows.map(item => ({ ...item, minimized: true })) })),
  close: id => set(state => ({ windows: state.windows.filter(item => item.id !== id) })),
  maximize: id => set(state => ({ windows: state.windows.map(item => item.id === id ? { ...item, maximized: !item.maximized, minimized: false, z: topZ(state.windows) } : item) })),
  move: (id, x, y) => set(state => ({ windows: state.windows.map(item => item.id === id && !item.maximized ? { ...item, ...constrain({ ...item, x, y }, viewport()) } : item) })),
  resize: (id, width, height) => set(state => ({ windows: state.windows.map(item => item.id === id && !item.maximized ? { ...item, ...constrain({ ...item, width: Math.min(width, viewport().width - item.x), height: Math.min(height, viewport().height - item.y) }, viewport()) } : item) })),
  fit: () => set(state => ({ windows: state.windows.map(item => ({ ...item, ...constrain(item, viewport()) })) })),
}))
