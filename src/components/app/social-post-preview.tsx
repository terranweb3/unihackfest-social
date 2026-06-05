import { Link } from "react-router-dom"

import {
  PlatformFeedPost,
  PartnerAvatar,
  SocialFeedCanvas,
} from "@/components/app/social-feed-post"
import { PlatformIcon } from "@/components/app/platform-icon"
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

export function PostPlatformBanner({
  language,
  platform,
  scheduledAt,
}: {
  language: Language
  platform?: SocialPost["platforms"][number]
  scheduledAt: string | null
}) {
  if (!platform) {
    return (
      <div className="rounded-md border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
        {t(language, "noPlatformSet")}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2.5 rounded-md border bg-muted/40 px-3 py-2">
      <PlatformIcon platformKey={platform.platform_key} />
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-snug">
          {t(language, "postOnPlatform")}{" "}
          <span className="text-foreground">{platform.name}</span>
        </p>
        {scheduledAt ? (
          <p className="text-xs text-muted-foreground">
            {t(language, "scheduledFor")} {formatSchedule(scheduledAt)}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">{t(language, "previewForPlatform")}</p>
        )}
      </div>
    </div>
  )
}

function PublishedBadge({
  post,
  compact = false,
  label,
}: {
  post: Pick<SocialPost, "published_url">
  compact?: boolean
  label?: string
}) {
  if (!post.published_url) return null

  return (
    <Badge
      className="h-5 gap-0.5 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600"
      asChild
    >
      <a href={post.published_url} rel="noreferrer" target="_blank">
        {label ?? "Published"}
        {compact ? null : " ↗"}
      </a>
    </Badge>
  )
}

export function ScheduledPostCard({
  activePartnerId,
  language,
  post,
  compact = false,
  downloadableImages = false,
  showMeta = true,
  showPlatformLabel = false,
  showEdit = false,
  showFeedChrome = false,
}: {
  activePartnerId?: string
  language: Language
  post: SocialPost
  compact?: boolean
  downloadableImages?: boolean
  showMeta?: boolean
  showPlatformLabel?: boolean
  showEdit?: boolean
  showFeedChrome?: boolean
}) {
  const platform = post.platforms[0]
  const caption = postCaption(post) || t(language, "emptyContent")
  const { images, videos, hasImages, hasVideos } = splitPostAssets(post.assets)
  const visibleReviewRows = activePartnerId
    ? post.visibility.filter((entry) => entry.partner_id === activePartnerId)
    : post.visibility
  const hasNeedsChanges = visibleReviewRows.some(
    (entry) => entry.review_status === "needs_changes"
  )
  const allApproved =
    visibleReviewRows.length > 0 &&
    visibleReviewRows.every((entry) => entry.review_status === "approved")
  const hasPending = visibleReviewRows.some((entry) => entry.review_status === "pending")
  const crossRequired = visibleReviewRows.filter((entry) => entry.cross_mkt_required)
  const crossDone = crossRequired.filter((entry) => entry.cross_mkt_done_at)

  return (
    <div className={cn("space-y-2", compact && "space-y-1.5")}>
      {showMeta ? (
        <div className="flex flex-wrap items-center gap-1">
          {hasNeedsChanges ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="destructive">
              {t(language, "reviewNeedsChanges")}
            </Badge>
          ) : allApproved ? (
            <Badge className="h-5 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600">
              {t(language, "reviewApproved")}
            </Badge>
          ) : hasPending ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "reviewPending")}
            </Badge>
          ) : null}
          {crossRequired.length > 0 ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="outline">
              {crossDone.length === crossRequired.length
                ? t(language, "crossMktPinged")
                : t(language, "crossMktRequired")}
              {activePartnerId ? null : ` ${crossDone.length}/${crossRequired.length}`}
            </Badge>
          ) : null}
          {post.published_url ? (
            <PublishedBadge post={post} compact label={t(language, "published")} />
          ) : null}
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

      {showPlatformLabel ? (
        <PostPlatformBanner
          language={language}
          platform={platform}
          scheduledAt={post.scheduled_at}
        />
      ) : null}

      <SocialFeedCanvas className={cn(compact && "p-1.5")}>
        <PlatformFeedPost
          caption={caption}
          downloadableImages={downloadableImages}
          images={images}
          language={language}
          videos={videos}
          partner={null}
          platformKey={platform?.platform_key}
          showChrome={showFeedChrome}
        />
      </SocialFeedCanvas>
    </div>
  )
}
