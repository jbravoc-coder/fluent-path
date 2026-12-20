let context: AudioContext | null = null

// Browsers permit audio only after an explicit user gesture.
export function unlockTimerSound() {
  try {
    if (typeof window === 'undefined' || !window.AudioContext) return
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume().catch(() => {})
  } catch { /* Sound is optional on devices without audio support. */ }
}
export function notifyTimerCompletion(message: string, soundEnabled: boolean, notificationsEnabled: boolean) {
  if (soundEnabled && context && context.state === 'running') {
    try {
      const oscillator = context.createOscillator(), gain = context.createGain(), now = context.currentTime
      oscillator.type = 'sine'; oscillator.frequency.value = 660
      gain.gain.setValueAtTime(0.001, now); gain.gain.exponentialRampToValueAtTime(0.15, now + 0.02); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7)
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(now); oscillator.stop(now + 0.7)
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
    } catch { /* Continue without sound if the device cannot play it. */ }
  }
  if (notificationsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState === 'hidden') {
    try { new Notification('FluentPath practice timer', { body: message }) } catch { /* Notifications may be unavailable in some browsers. */ }
  }
}
