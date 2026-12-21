import { useEffect, useState, type CSSProperties } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import WorkspaceBar from './components/WorkspaceBar'
import Toast from './components/Toast'
import Home from './screens/Home'
import Profile from './screens/Profile'
import Services from './screens/Services'
import Login from './screens/Login'
import AppHost from './screens/AppHost'
import AuthCallback from './screens/AuthCallback'
import { useLibrary } from './state/library'
import { appById } from './data/catalog'
import Windows from './features/workspace/Windows'
import { useWorkspace } from './features/workspace/store'
import { THEMES } from './miniapps/speed-reader/SettingsPanel'
import { loadSettings, SETTINGS_KEY } from './miniapps/speed-reader/reader-model'

function OpenActivity() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const open = useWorkspace(state => state.open)
  useEffect(() => { if (appById(id)) { open(id); navigate('/home', { replace: true }) } }, [id, navigate, open])
  return appById(id) ? null : <AppHost />
}

export default function App() {
  const [appearance, setAppearance] = useState(loadSettings)
  useEffect(() => {
    const refresh = () => setAppearance(loadSettings())
    const onStorage = (event: StorageEvent) => { if (event.key === SETTINGS_KEY || event.key === null) refresh() }
    window.addEventListener('appearance:changed', refresh)
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    return () => { window.removeEventListener('appearance:changed', refresh); window.removeEventListener('storage', onStorage); window.removeEventListener('focus', refresh) }
  }, [])
  const theme = THEMES.find(item => item.id === appearance.theme) ?? THEMES[0]
  const themeVars = {
    '--bg': theme.bg, '--bg-2': theme.bg, '--surface': theme.panel, '--surface-2': theme.soft, '--surface-3': theme.soft,
    '--ink': theme.ink, '--ink-2': theme.ink, '--muted': theme.muted, '--muted-2': theme.muted,
    '--line': theme.line, '--line-strong': theme['button-line'], '--accent': theme.accent, '--accent-ink': theme.accent, '--accent-soft': theme.soft,
    '--theme-on-accent': theme['on-accent'], '--color-practice-ink': theme.ink, '--color-practice-muted': theme.muted,
    '--color-practice-control': theme.accent, '--color-practice-accent': theme.accent, '--color-practice-border': theme['button-line'],
    colorScheme: theme.dark ? 'dark' : 'light',
  } as CSSProperties
  const startupApp = useLibrary((s) => s.startupApp)
  const startup = startupApp && appById(startupApp) ? startupApp : null

  return (
    <div className="app-frame" style={themeVars} data-theme={theme.id}>
      <Routes>
        <Route path="/" element={startup ? <Navigate to={`/app/${startup}`} replace /> : <Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/store" element={<Navigate to="/home" replace />} />
        <Route path="/library" element={<Navigate to="/home" replace />} />
        <Route path="/feed" element={<Navigate to="/home" replace />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings/services" element={<Services />} />
        <Route path="/login" element={<Login />} />
        <Route path="/app/:id" element={<OpenActivity />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      <Windows />
      <WorkspaceBar />
      <Toast />
    </div>
  )
}
