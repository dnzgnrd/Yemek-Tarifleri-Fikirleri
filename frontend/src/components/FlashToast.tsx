import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export interface FlashLocationState {
  toast?: string
}

/** location.state.toast ile gelen tek seferlik bildirim */
export function FlashToast() {
  const location = useLocation()
  const navigate = useNavigate()
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const state = location.state as FlashLocationState | null
    const toast = state?.toast
    if (!toast) return
    setMessage(toast)
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(() => setMessage(null), 4000)
    return () => window.clearTimeout(t)
  }, [message])

  if (!message) return null

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-md border border-cream-dark bg-ink px-4 py-3 text-center text-sm text-cream shadow-lg sm:left-auto sm:right-6"
    >
      {message}
    </div>
  )
}
