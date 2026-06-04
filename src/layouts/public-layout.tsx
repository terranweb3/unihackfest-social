import { CalendarDays, Languages, RefreshCw } from "lucide-react"
import { Link, Outlet } from "react-router-dom"

import type { AppContext } from "@/app/app-context"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"

export function PublicLayout({
  context,
  error,
}: {
  context: AppContext
  error: string
}) {
  const { language, reload, setLanguage } = context

  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="border-b bg-background/95">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3 py-2.5 md:flex-row md:items-center md:justify-between md:px-4">
          <Link className="flex items-center gap-2 font-heading text-base font-semibold" to="/">
            <CalendarDays className="size-5" />
            {t(language, "appName")}
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLanguage(language === "vi" ? "en" : "vi")}
            >
              <Languages />
              {language === "vi" ? "EN" : "VI"}
            </Button>
            <Button type="button" variant="outline" onClick={reload}>
              <RefreshCw />
              {t(language, "refresh")}
            </Button>
          </div>
        </div>
      </header>
      <section className="page-shell mx-auto max-w-6xl">
        {error ? (
          <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        <Outlet context={context} />
      </section>
    </main>
  )
}
