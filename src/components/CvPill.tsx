import { Download } from 'lucide-react'
import { profile } from '../data'
import { mediaSrc } from '../lib/media'
import { pill, Roll } from './Roll'

/** A CV download pill, wherever the CV is offered. */
export function CvPill({ children = 'Curriculum vitae' }: { children?: string }) {
  if (!profile.cvUrl) return null
  return (
    <a href={mediaSrc(profile.cvUrl)} download="Takudzwa-Masendeke-CV.pdf" className={`${pill()} print:hidden`}>
      <Download className="h-3.5 w-3.5" strokeWidth={1.25} /> <Roll>{children}</Roll>
    </a>
  )
}
