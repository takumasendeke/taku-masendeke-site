import { TODO } from '../data'

/** Content text; the TODO marker renders as a discreet gold "to add" note. */
export function Txt({ children, className }: { children: string; className?: string }) {
  if (!children.includes(TODO)) return <span className={className}>{children}</span>
  return (
    <span className={className}>
      {children.split(TODO).map((p, i) => (
        <span key={i}>
          {i > 0 && (
            <span className="todo-mark" title={TODO}>
              to add
            </span>
          )}
          {p}
        </span>
      ))}
    </span>
  )
}
