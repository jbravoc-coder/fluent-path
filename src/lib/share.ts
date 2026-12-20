export type ShareResult = 'shared' | 'copied' | 'manual'

export function appUrl(id: string) {
  return `${window.location.origin}/app/${id}`
}

/**
 * Comparte un enlace de app.
 * Orden: hoja nativa → portapapeles → selección manual (la UI debe mostrar el enlace).
 */
export async function shareApp(url: string, title: string): Promise<ShareResult> {
  const data = { title, text: `${title} · FluentPath`, url }

  if (typeof navigator.share === 'function') {
    try {
      if (!navigator.canShare || navigator.canShare(data)) {
        await navigator.share(data)
        return 'shared'
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared'
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url)
      return 'copied'
    } catch {
      /* sin permiso o documento no enfocado */
    }
  }

  try {
    const area = document.createElement('textarea')
    area.value = url
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    if (ok) return 'copied'
  } catch {
    /* último recurso: manual */
  }

  return 'manual'
}
