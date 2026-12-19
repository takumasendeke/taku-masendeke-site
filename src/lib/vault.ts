import { profile } from '../data'

const KEY = 'tam.vault.v1'

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const expected = () => profile.vault.passphraseSha256.toLowerCase()

/** Hash the passphrase with Web Crypto; on match, remember the hash in localStorage. */
export async function unlockVault(passphrase: string) {
  const ok = (await sha256Hex(passphrase)) === expected()
  if (ok) localStorage.setItem(KEY, expected())
  return ok
}

/** Unlocked only while the stored hash matches the configured one; changing the passphrase relocks. */
export function isVaultUnlocked() {
  try {
    return localStorage.getItem(KEY) === expected()
  } catch {
    return false
  }
}

export const lockVault = () => localStorage.removeItem(KEY)
