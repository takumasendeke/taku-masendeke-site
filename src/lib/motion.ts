/** Shared spring — the house physics for every transition. */
export const spring = { type: 'spring', stiffness: 380, damping: 30 } as const
export const softSpring = { type: 'spring', stiffness: 220, damping: 32 } as const
