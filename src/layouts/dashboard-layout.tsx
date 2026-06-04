import {
  CalendarDays,
  Languages,
  LogOut,
  RefreshCw,
  Users,
} from "lucide-react"
import { Link, Outlet, useNavigate } from "react-router-dom"

import type { AppContext } from "@/app/app-context"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { t } from "@/lib/i18n"
import { supabase } from "@/lib/supabase"

export function DashboardLayout({
  context,
  error,
}: {
  context: AppContext
  error: string
}) {
  const { data, language, reload, setLanguage } = context
  const navigate = useNavigate()
  const navItems = [
    { href: "/", label: t(language, "postSchedule"), icon: CalendarDays },
    { href: "/admin/partners", label: t(language, "partners"), icon: Users },
  ]

  async function signOut() {
    await supabase?.auth.signOut()
    navigate("/login")
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="grid min-h-svh md:grid-cols-[260px_1fr]">
        <aside className="border-b border-border bg-muted/30 p-3 md:border-b-0 md:border-r md:p-4">
          <div className="mb-4 space-y-0.5">
            <h1 className="text-base font-semibold leading-snug">{t(language, "appName")}</h1>
            <p className="text-sm text-muted-foreground">{data.profile?.email}</p>
          </div>
          <nav className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {navItems.map((item) => (
              <Button key={item.href} asChild variant="ghost" className="justify-start">
                <Link to={item.href}>
                  <item.icon />
                  {item.label}
                </Link>
              </Button>
            ))}
          </nav>
          <Separator className="my-3" />
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-center"
              onClick={() => setLanguage(language === "vi" ? "en" : "vi")}
            >
              <Languages />
              {language === "vi" ? "EN" : "VI"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-center"
              onClick={reload}
            >
              <RefreshCw />
              {t(language, "refresh")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="col-span-2 w-full justify-center"
              onClick={signOut}
            >
              <LogOut />
              {t(language, "logout")}
            </Button>
          </div>
        </aside>

        <section className="page-shell min-w-0">
          {error ? (
            <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          ) : null}
          <Outlet context={context} />
        </section>
      </div>
    </main>
  )
}
