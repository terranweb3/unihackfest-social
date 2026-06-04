import { Languages, RefreshCw } from "lucide-react"
import { Outlet, useLocation } from "react-router-dom"

import type { AppContext } from "@/app/app-context"
import { AppLogo } from "@/components/app/app-logo"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import { isCalendarRoute } from "@/lib/routes"
import { cn } from "@/lib/utils"

export function PublicLayout({
  context,
  error,
}: {
  context: AppContext
  error: string
}) {
  const { language, reload, setLanguage } = context
  const location = useLocation()
  const calendarRoute = isCalendarRoute(location.pathname)

  return (
    <main className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="shrink-0 border-b bg-background/95">
        <div
          className={cn(
            "flex w-full flex-col gap-2 md:flex-row md:items-center md:justify-between",
            calendarRoute ? "calendar-chrome py-2" : "page-shell"
          )}
        >
          <AppLogo name={t(language, "appName")} to="/" />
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
      <section
        className={cn(
          "flex w-full min-w-0 flex-1 flex-col",
          calendarRoute ? "min-h-0 overflow-hidden" : "page-shell"
        )}
      >
        {error ? (
          <div
            className={cn(
              "rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive",
              calendarRoute ? "calendar-chrome mt-2" : "mb-4"
            )}
          >
            {error}
          </div>
        ) : null}
        <Outlet context={context} />
      </section>
    </main>
  )
}
