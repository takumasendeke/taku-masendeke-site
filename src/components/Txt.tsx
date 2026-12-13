import { TODO } from '../data'

/** Renders content text, turning the TODO marker into a discreet "To add" tag. */
export function Txt({ children, className }: { children: string; className?: string }) {
  if (!children.includes(TODO)) return <span className={className}>{children}</span>
  const parts = children.split(TODO)
  return (
    <span className={className}>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && (
            <span className="todo-mark text-[0.8em] font-medium" title={TODO}>
              To add
            </span>
          )}
          {p}
        </span>
      ))}
    </span>
  )
}
