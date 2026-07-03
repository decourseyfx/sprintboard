// Password prompt shown when a viewer tries to switch from View mode into Edit
// mode. Verification is delegated to the store seam (verifyEditPassword), so it
// works in both backends — server-checked in shared mode, env-var in local mode.
// This is a friction gate, not hard security (see README / schema.sql).

import { useEffect, useRef, useState } from 'react'
import { verifyEditPassword } from '../store/store'

export function PasswordModal({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void
  onCancel: () => void
}) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [checking, setChecking] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus the field on open, and let Escape cancel from anywhere.
  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  async function submit() {
    if (checking || !password) return
    setChecking(true)
    setError(false)
    const ok = await verifyEditPassword(password)
    if (ok) {
      onSuccess()
    } else {
      setError(true)
      setChecking(false)
      setPassword('')
      inputRef.current?.focus()
    }
  }

  return (
    <div className="modal__overlay" onMouseDown={onCancel}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pw-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="modal__title" id="pw-title">
          Enter edit password
        </h2>
        <p className="modal__hint">
          Editing is password-protected. Enter the password to unlock edit mode.
        </p>
        <input
          ref={inputRef}
          className="toolbar__input modal__input"
          type="password"
          value={password}
          placeholder="Password"
          aria-invalid={error}
          onChange={(e) => {
            setPassword(e.target.value)
            if (error) setError(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit()
          }}
        />
        {error && (
          <p className="modal__error" role="alert">
            Incorrect password — still in view mode.
          </p>
        )}
        <div className="modal__actions">
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn--primary" onClick={() => void submit()} disabled={checking || !password}>
            {checking ? 'Checking…' : 'Unlock editing'}
          </button>
        </div>
      </div>
    </div>
  )
}
