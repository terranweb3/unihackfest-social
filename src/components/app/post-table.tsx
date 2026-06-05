import { Link } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { t } from "@/lib/i18n"
import type { Language, SocialPost } from "@/lib/socials-types"
import { formatSchedule } from "@/components/app/time"
import { StatusBadge } from "@/components/app/status-badge"

export function PostTable({
  posts,
  language,
}: {
  posts: SocialPost[]
  language: Language
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t(language, "title")}</TableHead>
          <TableHead>{t(language, "status")}</TableHead>
          <TableHead>{t(language, "schedule")}</TableHead>
          <TableHead>{t(language, "platforms")}</TableHead>
          <TableHead>{t(language, "visiblePartners")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {posts.map((post) => (
          <TableRow key={post.id}>
            <TableCell>
              <Link className="font-medium hover:underline" to={`/posts/${post.id}`}>
                {post.title}
              </Link>
            </TableCell>
            <TableCell>
              <StatusBadge status={post.status} language={language} />
            </TableCell>
            <TableCell>{formatSchedule(post.scheduled_at)}</TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {post.platforms.map((platform) => (
                  <Badge key={platform.id} variant="outline">
                    {platform.name}
                  </Badge>
                ))}
              </div>
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {post.visibility.map((entry) => (
                  <Badge key={entry.partner_id} variant="secondary">
                    {entry.partner?.name ?? entry.partner_id.slice(0, 6)}
                  </Badge>
                ))}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
