import { Lock } from 'lucide-react'
import { motion, useAnimationControls } from 'motion/react'
import { useEffect, useState } from 'react'
import { unlockVault } from '../lib/vault'
import { Overlay } from './Overlay'

export function VaultModal({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked: () => void }) {
  const [pass, setPass] = useState('')
  const [error, setError] = useState(false)
  const shake = useAnimationControls()
  useEffect(() => {
    if (!open) {
      setPass('')
      setError(false)
    }
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pass) return
    if (await unlockVault(pass)) {
      onUnlocked()
      onClose()
    } else {
      setError(true)
      shake.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.4 } })
    }
  }

  return (
    <Overlay open={open} onClose={onClose} label="Private vault" variant="center">
      <form onSubmit={submit} className="p-8 sm:p-10">
        <div className="flex items-center justify-between">
          <p className="label">Private mode</p>
          <Lock className="h-4 w-4 text-accent" strokeWidth={1.25} />
        </div>
        <div className="rule mt-4" />
        <h2 className="serif mt-8 text-[44px]">The Vault</h2>
        <p className="mt-3 text-[14px] text-muted">Private plates, physique check-ins and personal logs. Enter the passphrase.</p>
        <motion.input
          animate={shake}
          type="password"
          autoComplete="current-password"
          value={pass}
          onChange={(e) => (setPass(e.target.value), setError(false))}
          placeholder="Passphrase"
          aria-invalid={error}
          className={`mono mt-8 w-full border-b bg-transparent pb-3 text-[16px] tracking-[0.1em] text-fg outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-faint ${error ? 'border-[#b8563f]' : 'border-line-2 focus:border-accent'}`}
        />
        <p className="mono mt-3 h-4 text-[11px] text-[#d0816c]" aria-live="polite">
          {error ? 'Passphrase not recognised' : ''}
        </p>
        <div className="mt-8 flex gap-3">
          <button type="submit" disabled={!pass} className="flex-1 rounded-full bg-fg py-3.5 text-[11px] font-medium tracking-[0.08em] uppercase text-canvas transition-[opacity,background-color] hover:bg-accent disabled:opacity-30">
            Unlock
          </button>
          <button type="button" onClick={onClose} className="rounded-full border border-line-2 px-5 text-[11px] font-medium tracking-[0.08em] uppercase text-muted hover:text-fg">
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  )
}
