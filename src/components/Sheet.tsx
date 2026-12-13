import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

/** iOS-style swipe-to-dismiss sheet (vaul) with a Liquid Glass body. */
export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-black/60" />
        <Drawer.Content
          aria-describedby={undefined}
          className="glass fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[94dvh] max-w-3xl flex-col rounded-t-[28px] bg-[rgba(17,17,21,0.94)] outline-none"
        >
          <Drawer.Handle className="mt-2.5 !h-[5px] !w-9 !bg-white/25" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <div className="overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
