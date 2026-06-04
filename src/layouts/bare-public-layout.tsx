import { Outlet } from "react-router-dom"

import type { AppContext } from "@/app/app-context"

export function BarePublicLayout({ context }: { context: AppContext }) {
  return (
    <main className="min-h-svh bg-[#f0f2f5] text-foreground">
      <Outlet context={context} />
    </main>
  )
}
