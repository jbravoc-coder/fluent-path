export type Access = 'guest' | 'account'

export type Category = 'Languages'

export type MiniAppKind = 'react' | 'html'

export type AppIconName = 'book-open' | 'headphones' | 'timer' | 'tasks' | 'translate' | 'writing'

export interface MiniApp {
  id: string
  name: string
  tagline: string
  description: string
  icon: AppIconName
  category: Category
  /** guest = usable without an account; account = requires the central login */
  access: Access
  kind: MiniAppKind
  /** path under /public for 'html' apps */
  entry?: string
  accent: string
  tags: string[]
  version: string
  sizeLabel: string
}

export interface MiniSession {
  user: { name: string; email: string } | null
  guest: boolean
  signedIn: boolean
}
