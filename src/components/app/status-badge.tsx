import { Badge } from "@/components/ui/badge"
import { t } from "@/lib/i18n"
import type { Language, SocialPost } from "@/lib/socials-types"

export function StatusBadge({
  status,
  language,
  compact = false,
}: {
  status: SocialPost["status"]
  language: Language
  compact?: boolean
}) {
  return (
    <Badge
      className={compact ? "h-5 px-1.5 text-[10px]" : undefined}
      variant={status === "scheduled" ? "default" : "secondary"}
    >
      {status === "scheduled" ? t(language, "scheduled") : t(language, "draft")}
    </Badge>
  )
}
