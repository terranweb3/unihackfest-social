import { useCallback, useEffect, useMemo, useRef, useState } from "react"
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

const loadTimeoutMs = 12_000

function timeoutMessage(label: string) {
  return `Không tải được ${label} sau ${loadTimeoutMs / 1000} giây. Bấm Tải lại để thử lại.`
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function withTimeout<T>(promise: PromiseLike<T>, message: string) {
  let timer: ReturnType<typeof setTimeout>

  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), loadTimeoutMs)
    }),
  ]).finally(() => clearTimeout(timer))
}

function App() {
  const [language, setLanguage] = useState<Language>("vi")
  const [session, setSession] = useState<Session | null>(null)
  const [data, setData] = useState<AppData>(initialData)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState("")
  const requestIdRef = useRef(0)

  const loadDataForSession = useCallback((currentSession: Session | null) => {
    return currentSession ? loadAppData() : loadPublicAppData()
  }, [])

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setError("")

    let currentSession: Session | null = null
    let sessionError = ""

    try {
      const { data: sessionData, error: nextSessionError } = await withTimeout(
        supabase!.auth.getSession(),
        timeoutMessage("phiên đăng nhập")
      )
      if (nextSessionError) throw nextSessionError
      currentSession = sessionData.session
    } catch (nextError) {
      sessionError = errorMessage(nextError)
    }

    const nextData = await withTimeout(
      loadDataForSession(currentSession),
      timeoutMessage("dữ liệu")
    )
    if (requestId !== requestIdRef.current) return

    setSession(currentSession)
    setData(nextData)
    if (sessionError) setError(sessionError)
  }, [loadDataForSession])

  useEffect(() => {
    if (!supabase) {
      return
    }

    let active = true

    async function hydrateSession() {
      if (!supabase) return
      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId
      setError("")
      setLoading(true)

      let currentSession: Session | null = null
      let sessionError = ""

      try {
        const { data: sessionData, error: nextSessionError } = await withTimeout(
          supabase.auth.getSession(),
          timeoutMessage("phiên đăng nhập")
        )
        if (nextSessionError) throw nextSessionError
        currentSession = sessionData.session
      } catch (nextError) {
        sessionError = errorMessage(nextError)
      }

      try {
        const nextData = await withTimeout(
          loadDataForSession(currentSession),
          timeoutMessage("dữ liệu")
        )
        if (!active || requestId !== requestIdRef.current) return

        setSession(currentSession)
        setData(nextData)
        if (sessionError) setError(sessionError)
      } catch (nextError) {
        if (!active || requestId !== requestIdRef.current) return
        setError(errorMessage(nextError))
        setSession(null)
        setData(initialData)
      } finally {
        if (active && requestId === requestIdRef.current) setLoading(false)
      }
    }

    void hydrateSession()

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (event === "INITIAL_SESSION") {
          setSession(nextSession)
          return
        }

        const requestId = requestIdRef.current + 1
        requestIdRef.current = requestId
        setSession(nextSession)
        setError("")

        try {
          const nextData = await withTimeout(
            loadDataForSession(nextSession),
            timeoutMessage("dữ liệu")
          )
          if (!active || requestId !== requestIdRef.current) return
          setData(nextData)
        } catch (nextError) {
          if (!active || requestId !== requestIdRef.current) return
          setError(errorMessage(nextError))
          setData(initialData)
        }
      }
    )

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [loadDataForSession])

  const isAdmin = data.profile?.app_role === "admin"
  const context = useMemo<AppContext>(
    () => ({
      data,
      language,
      isAdmin,
      reload,
      setLanguage,
    }),
    [data, isAdmin, language, reload]
  )
  const adminSession = Boolean(session && isAdmin)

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
