import { Link } from "react-router-dom"

import {
  PlatformFeedPost,
  PartnerAvatar,
  SocialFeedCanvas,
} from "@/components/app/social-feed-post"
import { formatSchedule } from "@/components/app/time"
import { StatusBadge } from "@/components/app/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import { platformCaption } from "@/lib/socials-api"
import { splitPostAssets } from "@/lib/post-media"
import type { Language, SocialPost } from "@/lib/socials-types"
import { cn } from "@/lib/utils"

function postCaption(
  post: Pick<SocialPost, "platforms" | "platform_content" | "content_vi" | "content_en">
) {
  const platformKey = post.platforms[0]?.platform_key ?? ""
  return platformCaption(post.platform_content, platformKey) || post.content_vi || post.content_en
}

function PublishedBadge({
  post,
  compact = false,
}: {
  post: Pick<SocialPost, "published_url">
  compact?: boolean
}) {
  if (!post.published_url) return null

  return (
    <Badge
      className="h-5 gap-0.5 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600"
      asChild
    >
      <a href={post.published_url} rel="noreferrer" target="_blank">
        Đã đăng
        {compact ? null : " ↗"}
      </a>
    </Badge>
  )
}

export function ScheduledPostCard({
  language,
  post,
  compact = false,
  downloadableImages = false,
  showMeta = true,
  showEdit = false,
  showFeedChrome = false,
}: {
  language: Language
  post: SocialPost
  compact?: boolean
  downloadableImages?: boolean
  showMeta?: boolean
  showEdit?: boolean
  showFeedChrome?: boolean
}) {
  const platform = post.platforms[0]
  const caption = postCaption(post) || t(language, "emptyContent")
  const { images, videos, hasImages, hasVideos } = splitPostAssets(post.assets)
  const partner = post.visibility[0]?.partner ?? null

  return (
    <div className={cn("space-y-2", compact && "space-y-1.5")}>
      {showMeta ? (
        <div className="flex flex-wrap items-center gap-1">
          {post.published_url ? <PublishedBadge post={post} compact /> : null}
          <StatusBadge compact status={post.status} language={language} />
          {!hasImages && !hasVideos ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "noMediaYet")}
            </Badge>
          ) : null}
          {hasVideos ? (
            <Badge className="h-5 gap-0.5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "hasVideo")}
            </Badge>
          ) : null}
          <Badge className="h-5 px-1.5 text-[10px]" variant="outline">
            {formatSchedule(post.scheduled_at)}
          </Badge>
          {platform ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="outline">
              {platform.name}
            </Badge>
          ) : null}
          {post.visibility.map((entry) => (
            <Badge
              key={entry.partner_id}
              className="h-5 gap-1 pl-0.5 pr-1.5 text-[10px]"
              variant="secondary"
            >
              {entry.partner ? <PartnerAvatar partner={entry.partner} size="sm" /> : null}
              {entry.partner?.name ?? entry.partner_id.slice(0, 6)}
            </Badge>
          ))}
          {showEdit && !compact ? (
            <Button asChild className="ml-auto h-7 px-2 text-xs" size="sm" variant="outline">
              <Link to={`/admin/posts/${post.id}`}>{t(language, "edit")}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      <SocialFeedCanvas className={cn(compact && "p-1.5")}>
        <PlatformFeedPost
          caption={caption}
          downloadableImages={downloadableImages}
          images={images}
          videos={videos}
          partner={partner}
          platformKey={platform?.platform_key}
          showChrome={showFeedChrome}
        />
      </SocialFeedCanvas>
    </div>
  )
}
