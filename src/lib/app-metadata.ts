import { t } from "@/lib/i18n"
import type { Language } from "@/lib/socials-types"

export function appName(language: Language) {
  return t(language, "appName")
}

export const APP_THEME_COLOR = "#7ec8f0"

export function resolveDocumentTitle(pathname: string, language: Language) {
  if (pathname === "/login") return t(language, "login")
  if (pathname.startsWith("/admin/partners")) return t(language, "partners")
  if (pathname === "/admin/posts/new") return t(language, "createSamplePost")
  if (pathname.startsWith("/admin/posts/")) return t(language, "updateSamplePost")
  if (pathname.startsWith("/posts/")) return t(language, "posts")
  if (pathname.startsWith("/partners/")) return t(language, "postSchedule")

  return t(language, "postSchedule")
}

export function formatDocumentTitle(pageTitle: string, language: Language) {
  return `${pageTitle} · ${appName(language)}`
}
