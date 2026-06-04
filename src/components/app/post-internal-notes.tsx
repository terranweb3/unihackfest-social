import { StickyNote } from "lucide-react"

import { t } from "@/lib/i18n"
import type { Language } from "@/lib/socials-types"

export function PostInternalNotes({
  language,
  notes,
  compact = false,
}: {
  language: Language
  notes: string | null | undefined
  compact?: boolean
}) {
  const text = notes?.trim()
  if (!text) return null

  return (
    <div
      className={
        compact
          ? "rounded-md border border-amber-200/80 bg-amber-50/80 px-2 py-1.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
          : "rounded-md border border-amber-200/80 bg-amber-50/80 px-2.5 py-2 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
      }
    >
      <p className="mb-1 flex items-center gap-1.5 font-medium">
        <StickyNote className="size-3.5 shrink-0" />
        {t(language, "internalNotes")}
      </p>
      <p className={compact ? "line-clamp-3 whitespace-pre-wrap" : "whitespace-pre-wrap"}>
        {text}
      </p>
    </div>
  )
}
