import { Badge } from "@/components/ui/badge"
import { t } from "@/lib/i18n"
import type { Language, SocialPost } from "@/lib/socials-types"

export function StatusBadge({
  status,
  language,
}: {
  status: SocialPost["status"]
  language: Language
}) {
  return (
    <Badge variant={status === "scheduled" ? "default" : "secondary"}>
      {status === "scheduled" ? t(language, "scheduled") : t(language, "draft")}
    </Badge>
  )
}
