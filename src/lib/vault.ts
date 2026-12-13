import { profile } from '../data'

const KEY = 'tam.vault.v1'

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Verifies the passphrase and remembers the matching hash in localStorage. */
export async function unlockVault(passphrase: string): Promise<boolean> {
  const hash = await sha256Hex(passphrase)
  const ok = hash === profile.vault.passphraseSha256.toLowerCase()
  if (ok) localStorage.setItem(KEY, hash)
  return ok
}

/** True when the stored hash still matches the configured one (a changed passphrase relocks). */
export function isVaultUnlocked(): boolean {
  try {
    return localStorage.getItem(KEY) === profile.vault.passphraseSha256.toLowerCase()
  } catch {
    return false
  }
}

export function lockVault() {
  localStorage.removeItem(KEY)
}
