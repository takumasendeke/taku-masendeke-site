import { useLiquidGlass } from '@glinui/liquid-glass'
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'

interface GlassProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** Refraction strength in px; 0 disables the SVG displacement. */
  displacement?: number
  blur?: number
}

/**
 * Liquid Glass surface built on glinui's `useLiquidGlass` (SVG displacement refraction
 * on Chromium) layered with the `.glass` frost + specular rim. Use only for floating
 * chrome: the dock, pills, popovers and sheets.
 */
export function Glass({ children, className = '', style, displacement = 28, blur = 18, ...rest }: GlassProps) {
  const lg = useLiquidGlass({ displacement, blur, saturate: 1.8, disabled: displacement === 0 })
  return (
    <>
      {lg.svgFilter}
      <div ref={lg.ref} className={`glass ${className}`} style={{ ...(style as CSSProperties), ...lg.style }} {...rest}>
        {children}
      </div>
    </>
  )
}
