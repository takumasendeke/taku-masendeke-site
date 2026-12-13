import { Lock } from 'lucide-react'
import { motion, useAnimationControls } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { unlockVault } from '../lib/vault'
import { Modal } from './Modal'

export function VaultDialog({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked: () => void }) {
  const [pass, setPass] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const shake = useAnimationControls()

  useEffect(() => {
    if (open) {
      setPass('')
      setError(false)
      setTimeout(() => input.current?.focus(), 30)
    }
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pass || busy) return
    setBusy(true)
    const ok = await unlockVault(pass)
    setBusy(false)
    if (ok) {
      onUnlocked()
      onClose()
    } else {
      setError(true)
      shake.start({ x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.42 } })
    }
  }

  return (
    <Modal open={open} onClose={onClose} label="Private vault" className="max-w-sm">
      <form onSubmit={submit} className="flex flex-col items-center px-6 pb-6 pt-7 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
          <Lock className="h-5 w-5 text-ink" strokeWidth={1.5} />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold">Private Vault</h2>
        <p className="mt-1 text-[13px] text-ink-2">Enter the passphrase to show private entries.</p>
        <motion.input
          animate={shake}
          ref={input}
          type="password"
          autoComplete="current-password"
          value={pass}
          onChange={(e) => (setPass(e.target.value), setError(false))}
          placeholder="Passphrase"
          aria-invalid={error}
          className={`mt-5 h-11 w-full rounded-xl bg-black/30 px-4 text-[15px] text-ink outline-none shadow-[inset_0_0_0_1px_var(--color-hairline)] placeholder:text-ink-3 focus:shadow-[inset_0_0_0_1px_var(--color-signal)] ${error ? 'shadow-[inset_0_0_0_1px_#ff453a]' : ''}`}
        />
        <p className="mt-2 h-4 text-[12px] text-[#ff6961]" aria-live="polite">
          {error ? 'Incorrect passphrase' : ''}
        </p>
        <button type="submit" disabled={busy || !pass} className="mt-2 h-11 w-full rounded-xl bg-ink text-[15px] font-semibold text-obsidian transition-opacity disabled:opacity-40">
          Unlock
        </button>
      </form>
    </Modal>
  )
}
