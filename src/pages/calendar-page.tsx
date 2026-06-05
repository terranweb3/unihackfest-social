import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PostInternalNotes } from "@/components/app/post-internal-notes"
import { ScheduledPostCard } from "@/components/app/social-post-preview"
import { formatSchedule, formatScheduleTime } from "@/components/app/time"
import { StatusBadge } from "@/components/app/status-badge"

export { ScheduledPostCard } from "@/components/app/social-post-preview"
import { useAppContext } from "@/app/app-context"
import { t } from "@/lib/i18n"
import { deletePost, platformCaption } from "@/lib/socials-api"
import type { Partner, SocialPost } from "@/lib/socials-types"
import { splitPostAssets } from "@/lib/post-media"
import { cn } from "@/lib/utils"

const weekDays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

type CalendarViewMode = "month" | "week"


function selectedPlatformCaption(post: Pick<SocialPost, "platforms" | "platform_content" | "content_vi" | "content_en">) {
  const platformKey = post.platforms[0]?.platform_key ?? ""
  return platformCaption(post.platform_content, platformKey) || post.content_vi || post.content_en
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function startOfWeek(date: Date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const mondayOffset = (day.getDay() + 6) % 7
  return addDays(day, -mondayOffset)
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}

function postDateKey(post: SocialPost) {
  return post.scheduled_at ? dateKey(new Date(post.scheduled_at)) : null
}

function reviewEntries(post: SocialPost, activePartnerId?: string) {
  return activePartnerId
    ? post.visibility.filter((entry) => entry.partner_id === activePartnerId)
    : post.visibility
}

function needsCrossMktPing(post: SocialPost, activePartnerId?: string) {
  if (!post.scheduled_at || new Date(post.scheduled_at).getTime() > Date.now()) {
    return false
  }

  return reviewEntries(post, activePartnerId).some(
    (entry) => entry.cross_mkt_required && !entry.cross_mkt_done_at
  )
}

function ReviewBadges({
  activePartnerId,
  language,
  post,
}: {
  activePartnerId?: string
  language: "vi" | "en"
  post: SocialPost
}) {
  const entries = reviewEntries(post, activePartnerId)
  const needsChanges = entries.some((entry) => entry.review_status === "needs_changes")
  const approved =
    entries.length > 0 && entries.every((entry) => entry.review_status === "approved")
  const pending = entries.some((entry) => entry.review_status === "pending")
  const crossRequired = entries.filter((entry) => entry.cross_mkt_required)
  const crossDone = crossRequired.filter((entry) => entry.cross_mkt_done_at)

  return (
    <>
      {needsChanges ? (
        <Badge className="h-5 px-1.5 text-[10px]" variant="destructive">
          {t(language, "reviewNeedsChanges")}
        </Badge>
      ) : approved ? (
        <Badge className="h-5 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600">
          {t(language, "reviewApproved")}
        </Badge>
      ) : pending ? (
        <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
          {t(language, "reviewPending")}
        </Badge>
      ) : null}
      {crossRequired.length > 0 ? (
        <Badge
          className={
            crossDone.length === crossRequired.length
              ? "h-5 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600"
              : "h-5 px-1.5 text-[10px]"
          }
          variant={crossDone.length === crossRequired.length ? "default" : "outline"}
        >
          {crossDone.length === crossRequired.length
            ? t(language, "crossMktPinged")
            : t(language, "crossMktRequired")}
          {activePartnerId ? null : ` ${crossDone.length}/${crossRequired.length}`}
        </Badge>
      ) : null}
    </>
  )
}

function monthLabel(date: Date, language: "vi" | "en") {
  return new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(date)
}

function weekRangeLabel(weekStart: Date, language: "vi" | "en") {
  const weekEnd = addDays(weekStart, 6)
  const locale = language === "vi" ? "vi-VN" : "en-US"
  const start = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  }).format(weekStart)
  const end = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(weekEnd)

  return `${start} – ${end}`
}

function buildCalendarDays(cursor: Date, viewMode: CalendarViewMode) {
  if (viewMode === "week") {
    const weekStart = startOfWeek(cursor)
    return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  }

  const firstDay = startOfMonth(cursor)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const firstCalendarDay = addDays(firstDay, -mondayOffset)

  return Array.from({ length: 42 }, (_, index) => addDays(firstCalendarDay, index))
}

export function CalendarPage() {
  const { partnerSlug } = useParams()
  const { data, isAdmin, language, reload } = useAppContext()
  const routePartner = data.partners.find((partner) => partner.slug === partnerSlug)
  const posts = useMemo(() => [...data.posts].sort((left, right) => {
    const leftTime = left.scheduled_at ? new Date(left.scheduled_at).getTime() : 0
    const rightTime = right.scheduled_at ? new Date(right.scheduled_at).getTime() : 0

    if (!leftTime && !rightTime) {
      return new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    }

    if (!leftTime) return 1
    if (!rightTime) return -1

    return leftTime - rightTime
  }), [data.posts])

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div className="calendar-chrome flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b py-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">
            {routePartner
              ? `${t(language, "calendar")} ${routePartner.name}`
              : t(language, "postSchedule")}
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {routePartner
              ? t(language, "partnerSpecificPostsHint")
              : t(language, "postScheduleHint")}
          </p>
        </div>
        {isAdmin ? (
          <div className="flex shrink-0 flex-wrap gap-1.5">
            <Button asChild size="sm" variant="outline">
              <Link to="/admin/partners">{t(language, "partners")}</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/posts/new">{t(language, "createSamplePost")}</Link>
            </Button>
          </div>
        ) : null}
      </div>
      <ScheduleCalendar
        className="min-h-0 flex-1"
        isAdmin={isAdmin}
        language={language}
        partners={data.partners}
        reload={reload}
        routePartner={routePartner}
        posts={posts}
      />
    </div>
  )
}

function ScheduleCalendar({
  className,
  isAdmin,
  language,
  partners,
  reload,
  routePartner,
  posts,
}: {
  className?: string
  isAdmin: boolean
  language: "vi" | "en"
  partners: Partner[]
  reload: () => Promise<void>
  routePartner?: Partner
  posts: SocialPost[]
}) {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month")
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))
  const partnerFilter = routePartner?.id ?? "all"
  const [selectedPost, setSelectedPost] = useState<SocialPost | null>(null)

  function changeViewMode(mode: CalendarViewMode) {
    setViewMode(mode)
    setCursor((current) =>
      mode === "month" ? startOfMonth(current) : startOfWeek(current)
    )
  }

  function shiftPeriod(direction: -1 | 1) {
    setCursor((current) => {
      if (viewMode === "month") {
        return startOfMonth(
          new Date(current.getFullYear(), current.getMonth() + direction, 1)
        )
      }

      return addDays(startOfWeek(current), direction * 7)
    })
  }

  function goToCurrentPeriod() {
    setCursor(viewMode === "month" ? startOfMonth(new Date()) : startOfWeek(new Date()))
  }

  function changePartnerFilter(value: string) {
    if (value === "all") {
      navigate("/")
      return
    }

    const partner = partners.find((item) => item.id === value)
    if (partner) {
      navigate(`/partners/${partner.slug}`)
    }
  }

  const filteredPosts = useMemo(() => {
    if (partnerFilter === "all") return posts

    return posts.filter((post) =>
      post.visibility.some((entry) => entry.partner_id === partnerFilter)
    )
  }, [partnerFilter, posts])

  const calendarDays = useMemo(
    () => buildCalendarDays(cursor, viewMode),
    [cursor, viewMode]
  )

  const postsByDay = useMemo(() => {
    const grouped = new Map<string, SocialPost[]>()

    for (const post of filteredPosts) {
      const key = postDateKey(post)
      if (!key) continue

      grouped.set(key, [...(grouped.get(key) ?? []), post])
    }

    return grouped
  }, [filteredPosts])

  const draftPosts = filteredPosts.filter((post) => post.status === "draft")
  const unscheduledPosts = filteredPosts.filter((post) => !post.scheduled_at)
  const periodPostCount = calendarDays.reduce(
    (count, day) => count + (postsByDay.get(dateKey(day))?.length ?? 0),
    0
  )
  const periodLabel =
    viewMode === "month"
      ? monthLabel(cursor, language)
      : weekRangeLabel(startOfWeek(cursor), language)

  return (
    <>
      <div
        className={cn(
          "flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-background",
          className
        )}
      >
        <div className="calendar-chrome flex flex-wrap items-center justify-between gap-2 border-b py-2">
          <p className="text-xs text-muted-foreground">
            {periodPostCount} {t(language, "postsInPeriod")}{" "}
            {viewMode === "month" ? t(language, "monthUnit") : t(language, "weekUnit")} ·{" "}
            {draftPosts.length} {t(language, "draft").toLowerCase()} ·{" "}
            {unscheduledPosts.length} {t(language, "unscheduledSection").toLowerCase()}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border bg-muted/30 p-0.5">
              <Button
                className="h-7 px-2.5"
                size="sm"
                type="button"
                variant={viewMode === "month" ? "default" : "ghost"}
                onClick={() => changeViewMode("month")}
              >
                {t(language, "calendarViewMonth")}
              </Button>
              <Button
                className="h-7 px-2.5"
                size="sm"
                type="button"
                variant={viewMode === "week" ? "default" : "ghost"}
                onClick={() => changeViewMode("week")}
              >
                {t(language, "calendarViewWeek")}
              </Button>
            </div>
            <Select value={partnerFilter} onValueChange={changePartnerFilter}>
              <SelectTrigger className="h-8 w-full sm:w-48">
                <SelectValue placeholder={t(language, "partnerFilter")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t(language, "allPartners")}</SelectItem>
                {partners.map((partner) => (
                  <SelectItem key={partner.id} value={partner.id}>
                    <span className="inline-flex items-center gap-2">
                      <PartnerLogo partner={partner} size="sm" />
                      {partner.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button
                className="size-8"
                size="icon"
                variant="outline"
                type="button"
                onClick={() => shiftPeriod(-1)}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                className="h-8 min-w-32 px-2 text-sm"
                variant="outline"
                type="button"
                onClick={goToCurrentPeriod}
              >
                {periodLabel}
              </Button>
              <Button
                className="size-8"
                size="icon"
                variant="outline"
                type="button"
                onClick={() => shiftPeriod(1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="grid shrink-0 grid-cols-7 border-b bg-muted/30 text-center text-[11px] font-medium text-muted-foreground">
            {weekDays.map((day) => (
              <div key={day} className="border-r px-1 py-1.5 last:border-r-0">
                {day}
              </div>
            ))}
          </div>

          {filteredPosts.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
              {t(language, "noPosts")}
            </div>
          ) : (
            <div
              className={cn(
                "grid min-h-0 flex-1 grid-cols-1 md:grid-cols-7 md:gap-0",
                viewMode === "month" && "md:grid-rows-6"
              )}
            >
              {calendarDays.map((day) => (
                  <CalendarDayCell
                  key={dateKey(day)}
                  day={day}
                  dayPosts={postsByDay.get(dateKey(day)) ?? []}
                  isOutsidePeriod={
                    viewMode === "month" && day.getMonth() !== cursor.getMonth()
                  }
                  isToday={dateKey(day) === dateKey(new Date())}
                  language={language}
                  activePartnerId={routePartner?.id}
                  viewMode={viewMode}
                  onSelectPost={setSelectedPost}
                />
              ))}
            </div>
          )}
        </div>

        {(draftPosts.length > 0 || unscheduledPosts.length > 0) ? (
        <div className="calendar-chrome max-h-[min(40vh,20rem)] shrink-0 space-y-2 overflow-y-auto border-t py-3">
          {draftPosts.length ? (
            <div className="rounded-md border border-dashed border-amber-200/80 bg-amber-50/40 p-2.5 dark:border-amber-900/40 dark:bg-amber-950/20">
              <h3 className="text-sm font-medium">{t(language, "draftsSection")}</h3>
              <p className="mb-2 text-xs text-muted-foreground">
                {t(language, "draftsSectionHint")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {draftPosts.map((post) => (
                  <CalendarPostButton
                    key={post.id}
                    language={language}
                    activePartnerId={routePartner?.id}
                    post={post}
                    onSelect={() => setSelectedPost(post)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {unscheduledPosts.length ? (
            <div className="rounded-md border p-2.5">
              <h3 className="mb-2 text-sm font-medium">
                {t(language, "unscheduledSection")}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {unscheduledPosts.map((post) => (
                  <CalendarPostButton
                    key={post.id}
                    language={language}
                    activePartnerId={routePartner?.id}
                    post={post}
                    onSelect={() => setSelectedPost(post)}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
        ) : null}
      </div>

      <PostPreviewDialog
        language={language}
        isAdmin={isAdmin}
        activePartnerId={routePartner?.id}
        post={selectedPost}
        onDeleted={async () => {
          setSelectedPost(null)
          await reload()
        }}
        onOpenChange={(open) => {
          if (!open) setSelectedPost(null)
        }}
      />
    </>
  )
}

function CalendarDayCell({
  activePartnerId,
  day,
  dayPosts,
  isOutsidePeriod,
  isToday,
  language,
  viewMode,
  onSelectPost,
}: {
  activePartnerId?: string
  day: Date
  dayPosts: SocialPost[]
  isOutsidePeriod: boolean
  isToday: boolean
  language: "vi" | "en"
  viewMode: CalendarViewMode
  onSelectPost: (post: SocialPost) => void
}) {
  const isWeekView = viewMode === "week"

  return (
    <div
      className={cn(
        "flex min-h-28 flex-col border bg-background p-1.5 md:h-full md:min-h-0 md:border-0 md:border-r md:border-b md:last:border-r-0",
        !isWeekView && "md:min-h-0",
        isOutsidePeriod && "bg-muted/30 text-muted-foreground"
      )}
    >
      <div className="mb-1 flex shrink-0 items-center justify-between gap-1">
        <span
          className={cn(
            "grid size-6 place-items-center rounded-full text-xs font-medium",
            isToday && "bg-primary text-primary-foreground"
          )}
        >
          {day.getDate()}
        </span>
        {dayPosts.length ? (
          <Badge className="shrink-0" variant="secondary">
            {dayPosts.length}
          </Badge>
        ) : null}
      </div>
        <div
          className={cn(
          "min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-auto pr-0.5",
          isWeekView ? "max-h-64 md:max-h-none" : "max-h-48 md:max-h-none"
        )}
      >
        {dayPosts.map((post) => (
          <CalendarPostButton
            key={post.id}
            compact
            language={language}
            activePartnerId={activePartnerId}
            post={post}
            onSelect={() => onSelectPost(post)}
          />
        ))}
      </div>
    </div>
  )
}

function CalendarPostButton({
  activePartnerId,
  language,
  post,
  compact = false,
  onSelect,
}: {
  activePartnerId?: string
  language: "vi" | "en"
  post: SocialPost
  compact?: boolean
  onSelect: () => void
}) {
  const platform = post.platforms[0]
  const caption = selectedPlatformCaption(post) || t(language, "emptyContent")
  const partners = post.visibility
    .map((entry) => entry.partner?.name ?? entry.partner_id.slice(0, 6))
    .join(", ")
  const { hasImages, hasVideos } = splitPostAssets(post.assets)
  const notePreview = post.internal_notes?.trim()
  const crossMktDue = needsCrossMktPing(post, activePartnerId)

  if (compact) {
    return (
      <button
        className={cn(
          "group w-full rounded-md border bg-card px-2 py-1.5 text-left shadow-sm transition hover:border-primary/50 hover:bg-muted/50",
          crossMktDue && "border-amber-400 bg-amber-50/70 dark:bg-amber-950/20"
        )}
        type="button"
        onClick={onSelect}
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="line-clamp-1 text-xs font-semibold">{post.title}</span>
          {post.scheduled_at ? (
            <span className="shrink-0 text-[10px] text-muted-foreground">
              {formatScheduleTime(post.scheduled_at)}
            </span>
          ) : null}
        </div>
        {notePreview ? (
          <p className="mt-1 line-clamp-2 text-[10px] leading-3.5 text-amber-800 dark:text-amber-200">
            {notePreview}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <StatusBadge compact status={post.status} language={language} />
          <ReviewBadges activePartnerId={activePartnerId} language={language} post={post} />
          {post.published_url ? (
            <PublishedBadge post={post} compact label={t(language, "published")} />
          ) : null}
          {!hasImages && !hasVideos ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "noMediaYet")}
            </Badge>
          ) : null}
          {hasVideos ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "hasVideo")}
            </Badge>
          ) : null}
          {platform ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="outline">
              {platform.name}
            </Badge>
          ) : null}
        </div>
      </button>
    )
  }

  return (
    <button
      className={cn(
        "group w-full rounded-md border bg-card p-2 text-left shadow-sm transition hover:border-primary/50 hover:bg-muted/50",
        crossMktDue && "border-amber-400 bg-amber-50/70 dark:bg-amber-950/20"
      )}
      type="button"
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-1 text-sm font-semibold">{post.title}</span>
        {platform ? (
          <Badge className="shrink-0" variant="outline">
            {platform.name}
          </Badge>
        ) : null}
      </div>
      <p className="mt-1 line-clamp-2 text-xs leading-4 text-muted-foreground">{caption}</p>
      {notePreview ? (
        <p className="mt-1 line-clamp-2 text-xs text-amber-800 dark:text-amber-200">
          {notePreview}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <ReviewBadges activePartnerId={activePartnerId} language={language} post={post} />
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
          <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
            {t(language, "hasVideo")}
          </Badge>
        ) : null}
        {partners ? (
          <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
            {partners}
          </Badge>
        ) : null}
      </div>
    </button>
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
      <a
        href={post.published_url}
        rel="noreferrer"
        target="_blank"
        onClick={(event) => event.stopPropagation()}
      >
        {label ?? "Published"}
        {compact ? null : " ↗"}
      </a>
    </Badge>
  )
}

function PartnerLogo({
  partner,
  size = "md",
}: {
  partner: Pick<Partner, "name" | "logo_url">
  size?: "sm" | "md"
}) {
  const className = size === "sm" ? "size-5 text-[10px]" : "size-8 text-xs"

  if (partner.logo_url) {
    return (
      <img
        alt={partner.name}
        className={cn(className, "shrink-0 rounded-full bg-background object-contain ring-1 ring-border")}
        src={partner.logo_url}
      />
    )
  }

  return (
    <span
      className={cn(
        className,
        "grid shrink-0 place-items-center rounded-full bg-background font-semibold text-muted-foreground ring-1 ring-border"
      )}
    >
      {partner.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function PostPreviewDialog({
  activePartnerId,
  isAdmin,
  language,
  post,
  onDeleted,
  onOpenChange,
}: {
  activePartnerId?: string
  isAdmin: boolean
  language: "vi" | "en"
  post: SocialPost | null
  onDeleted: () => Promise<void>
  onOpenChange: (open: boolean) => void
}) {
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    if (!post || !isAdmin) return
    if (!window.confirm(t(language, "deletePostConfirm"))) return

    setDeleting(true)
    try {
      await deletePost(post.id)
      onOpenChange(false)
      await onDeleted()
    } catch (nextError) {
      window.alert((nextError as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  if (!post) {
    return <Dialog open={false} onOpenChange={onOpenChange} />
  }
  const activePartnerSlug = activePartnerId
    ? post.visibility.find((entry) => entry.partner_id === activePartnerId)?.partner?.slug
    : null
  const publicPostHref = activePartnerSlug
    ? `/posts/${post.id}?partner=${activePartnerSlug}`
    : `/posts/${post.id}`

  return (
    <Dialog open={Boolean(post)} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-h-[90vh] w-[min(100vw-2rem,56rem)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-none">
        <DialogHeader className="border-b px-3 py-3 pr-12">
          <DialogTitle className="text-base">{post.title}</DialogTitle>
          <DialogDescription className="text-xs">
            {post.platforms[0]?.name
              ? `${post.platforms[0].name} · ${formatSchedule(post.scheduled_at)}`
              : formatSchedule(post.scheduled_at)}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-2 overflow-y-auto p-3">
          <PostInternalNotes compact language={language} notes={post.internal_notes} />
          <ScheduledPostCard
            activePartnerId={activePartnerId}
            language={language}
            post={post}
            compact
          />
          {post.visibility.length > 0 ? (
            <div className="rounded-md border bg-muted/30 p-2 text-xs">
              <p className="mb-1 font-medium">{t(language, "partnerReviewStatus")}</p>
              <div className="grid gap-1">
                {post.visibility.map((entry) => (
                  <div
                    key={entry.partner_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background px-2 py-1"
                  >
                    <span className="font-medium">
                      {entry.partner?.name ?? entry.partner_id.slice(0, 6)}
                    </span>
                    <span className="text-muted-foreground">
                      {t(language, `review_${entry.review_status}`)}
                      {entry.cross_mkt_required
                        ? ` · ${
                            entry.cross_mkt_done_at
                              ? t(language, "crossMktPinged")
                              : t(language, "crossMktRequired")
                          }`
                        : ""}
                    </span>
                    {entry.review_note ? (
                      <span className="basis-full text-muted-foreground">
                        {entry.review_note}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <DialogFooter className="mx-0 mb-0 flex-wrap gap-1.5 rounded-none bg-background/95 p-2">
          {isAdmin ? (
            <Button
              disabled={deleting}
              type="button"
              variant="destructive"
              onClick={handleDelete}
            >
              {deleting ? t(language, "deleting") : t(language, "delete")}
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to={publicPostHref}>{t(language, "viewPostPage")}</Link>
          </Button>
          {isAdmin ? (
            <Button asChild disabled={deleting}>
              <Link to={`/admin/posts/${post.id}`}>{t(language, "edit")}</Link>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
