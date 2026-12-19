/** House easing — slow out, precise settle. */
export const LUX = [0.16, 1, 0.3, 1] as const
export const lux = (duration = 1.2, delay = 0) => ({ duration, delay, ease: LUX })

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
export const roman = (n: number) => ROMAN[n - 1] ?? String(n)
export const pad = (n: number) => String(n).padStart(2, '0')
