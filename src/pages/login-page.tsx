import { useState } from "react"
import type { FormEvent } from "react"
import { Languages } from "lucide-react"

import { AppLogo } from "@/components/app/app-logo"
import { Field } from "@/components/app/form-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { t } from "@/lib/i18n"
import type { Language } from "@/lib/socials-types"
import { isSupabaseConfigured, supabase } from "@/lib/supabase"

export function LoginPage({
  language,
  setLanguage,
}: {
  language: Language
  setLanguage: (language: Language) => void
}) {
  const [email, setEmail] = useState("terran@corelia.academy")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    setBusy(true)
    setMessage("")
    const result = await supabase.auth.signInWithPassword({ email, password })

    setBusy(false)
    if (result.error) {
      setMessage(result.error.message)
    }
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <section className="mx-auto grid min-h-svh w-full max-w-6xl grid-rows-[auto_1fr] px-4 py-5 md:px-8">
        <header className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setLanguage(language === "vi" ? "en" : "vi")}
          >
            <Languages />
            {language === "vi" ? "EN" : "VI"}
          </Button>
        </header>

        <div className="grid items-center gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="space-y-5">
            <div className="space-y-3">
              <AppLogo
                imageClassName="size-14"
                name={t(language, "appName")}
                to={null}
              />
              <p className="text-sm font-medium uppercase text-muted-foreground">
                UniHackFest operations
              </p>
              <h1 className="max-w-3xl text-3xl font-semibold tracking-tight md:text-5xl">
                {t(language, "appName")}
              </h1>
              <p className="max-w-2xl text-lg text-muted-foreground">
                {t(language, "tagline")}
              </p>
            </div>
            <div className="grid max-w-2xl gap-3 md:grid-cols-2">
              <InfoTile label={t(language, "postSchedule")} value="Schedule" />
              <InfoTile label={t(language, "sendToPartners")} value="Partner send" />
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t(language, "login")}</CardTitle>
              <CardDescription>{t(language, "accountIssuedHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleSubmit}>
                <Field label={t(language, "email")}>
                  <Input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </Field>
                <Field label={t(language, "password")}>
                  <Input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={6}
                  />
                </Field>
                {message ? (
                  <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {message}
                  </p>
                ) : null}
                {!isSupabaseConfigured ? (
                  <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {t(language, "missingEnv")}
                  </p>
                ) : null}
                <Button className="w-full" disabled={busy || !isSupabaseConfigured}>
                  {busy ? "..." : t(language, "login")}
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                  {t(language, "manualAccountNotice")}
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  )
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  )
}
