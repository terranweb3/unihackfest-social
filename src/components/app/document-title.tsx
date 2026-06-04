import { useEffect } from "react"
import { useLocation } from "react-router-dom"

import {
  APP_NAME,
  formatDocumentTitle,
  resolveDocumentTitle,
} from "@/lib/app-metadata"
import type { Language } from "@/lib/socials-types"

export function DocumentTitle({ language }: { language: Language }) {
  const { pathname } = useLocation()

  useEffect(() => {
    const pageTitle = resolveDocumentTitle(pathname, language)
    document.title =
      pathname === "/" || pathname === "/calendar" || pathname === "/posts"
        ? APP_NAME
        : formatDocumentTitle(pageTitle)
  }, [language, pathname])

  return null
}
