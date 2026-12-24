import { useEffect, useRef, useState } from 'react'

const TOKEN_KEY = 'career_copilot_token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null // storage can be blocked by browser settings
  }
}

export function signOut() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // nothing was stored
  }
  window.location.reload()
}

// Shows Google's button, swaps Google's credential for our own token, then calls onSignedIn.
export function SignIn({ apiBase, onSignedIn }) {
  const buttonRef = useRef(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function handleCredential({ credential }) {
      setError(null)
      try {
        const res = await fetch(`${apiBase}/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential }),
        })
        if (!res.ok) throw new Error()
        const data = await res.json()
        localStorage.setItem(TOKEN_KEY, data.access_token)
        onSignedIn()
      } catch {
        setError('Sign-in failed. Please try again.')
      }
    }

    function showButton() {
      window.google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: handleCredential,
      })
      window.google.accounts.id.renderButton(buttonRef.current, { theme: 'filled_black', size: 'large' })
    }

    if (window.google?.accounts) {
      showButton()
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = showButton
    script.onerror = () => setError('Could not load Google sign-in. Check your connection.')
    document.head.appendChild(script)
    return () => {
      script.onload = null
    }
  }, [apiBase, onSignedIn])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 font-sans px-6 text-center">
      <h1 className="font-mono text-2xl text-ink tracking-tight">Career Copilot</h1>
      <p className="text-muted text-sm">Sign in to upload your resume and find matching jobs.</p>
      <div ref={buttonRef} />
      {error && <p className="text-secondary text-sm">{error}</p>}
    </div>
  )
}