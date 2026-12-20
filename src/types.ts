export type Access = 'guest' | 'account'

export type Category =
  | 'Productivity'
  | 'Utilities'
  | 'Finance'
  | 'Learning'
  | 'Languages'
  | 'Health'
  | 'Social'
  | 'Legal'
  | 'Business'
  | 'Experimental'

export type MiniAppKind = 'react' | 'html'

export type AppIconName =
  | 'book-open'
  | 'headphones'
  | 'timer'
  | 'calculator'
  | 'wallet'
  | 'heart-pulse'
  | 'users'
  | 'flask-conical'
  | 'notebook-pen'
  | 'sparkles'
  | 'qr-code'
  | 'receipt'
  | 'banknote'
  | 'scale'
  | 'briefcase'
  | 'file-text'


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
