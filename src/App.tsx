import { useCallback, useEffect, useMemo, useState } from "react"
import { RefreshCw } from "lucide-react"
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom"
import type { Session } from "@supabase/supabase-js"

import type { AppContext } from "@/app/app-context"
import { initialData } from "@/app/app-context"
import { BarePublicLayout } from "@/layouts/bare-public-layout"
import { DashboardLayout } from "@/layouts/dashboard-layout"
import { PublicLayout } from "@/layouts/public-layout"
import { DocumentTitle } from "@/components/app/document-title"
import { CalendarPage } from "@/pages/calendar-page"
import { LoginPage } from "@/pages/login-page"
import { PartnersPage } from "@/pages/partners-page"
import { PublicPostPage } from "@/pages/public-post-page"
import { PostEditorPage } from "@/pages/post-editor-page"
import { loadAppData, loadPublicAppData } from "@/lib/socials-api"
import type { AppData, Language } from "@/lib/socials-types"
import { isSupabaseConfigured, supabase } from "@/lib/supabase"

function App() {
  const [language, setLanguage] = useState<Language>("vi")
  const [session, setSession] = useState<Session | null>(null)
  const [data, setData] = useState<AppData>(initialData)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState("")

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return
    setError("")
    const {
      data: { session: currentSession },
    } = await supabase!.auth.getSession()
    const nextData = currentSession ? await loadAppData() : await loadPublicAppData()
    setData(nextData)
  }, [])

  useEffect(() => {
    if (!supabase) return

    async function hydrateSession() {
      if (!supabase) return
      const { data: sessionData } = await supabase.auth.getSession()
      setSession(sessionData.session)
      await reload()
      setLoading(false)
    }

    hydrateSession().catch((nextError: Error) => {
      setError(nextError.message)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        setSession(nextSession)
        if (nextSession) {
          try {
            await reload()
          } catch (nextError) {
            setError((nextError as Error).message)
          }
        } else {
          try {
            const nextData = await loadPublicAppData()
            setData(nextData)
          } catch (nextError) {
            setError((nextError as Error).message)
            setData(initialData)
          }
        }
      }
    )

    return () => subscription.subscription.unsubscribe()
  }, [reload])

  const context = useMemo<AppContext>(
    () => ({
      data,
      language,
      isAdmin: data.profile?.app_role === "admin",
      reload,
      setLanguage,
    }),
    [data, language, reload]
  )
  const adminSession = Boolean(session && context.isAdmin)

  if (loading) {
    return (
      <main className="grid min-h-svh place-items-center bg-background">
        <RefreshCw className="size-6 animate-spin text-muted-foreground" />
      </main>
    )
  }

  return (
    <BrowserRouter>
      <DocumentTitle language={language} />
      <Routes>
        <Route
          path="/login"
          element={
            adminSession ? (
              <Navigate replace to="/" />
            ) : (
              <LoginPage language={language} setLanguage={setLanguage} />
            )
          }
        />
        <Route
          element={
            <PublicLayout context={context} error={error} />
          }
        >
          <Route index element={<CalendarPage />} />
          <Route path="partners/:partnerSlug" element={<CalendarPage />} />
          <Route path="posts" element={<CalendarPage />} />
          <Route path="calendar" element={<CalendarPage />} />
        </Route>
        <Route element={<BarePublicLayout context={context} />}>
          <Route path="posts/:postId" element={<PublicPostPage />} />
        </Route>
        <Route
          element={
            adminSession ? (
              <DashboardLayout context={context} error={error} />
            ) : (
              <Navigate replace to="/login" />
            )
          }
        >
          <Route path="admin/partners" element={<PartnersPage />} />
          <Route path="admin/posts/new" element={<PostEditorPage />} />
          <Route path="admin/posts/:postId" element={<PostEditorPage />} />
        </Route>
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
