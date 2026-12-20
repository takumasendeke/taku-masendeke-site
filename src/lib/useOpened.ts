import { useState } from 'react'

/**
 * True from the first render in which `open` is true. A lazily loaded overlay mounts then and
 * stays mounted, so it can still animate closed.
 */
export function useOpened(open: boolean) {
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  return opened || open
}
