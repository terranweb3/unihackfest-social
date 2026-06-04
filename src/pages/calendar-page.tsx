import { useMemo, useState } from "react"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { PageHeader } from "@/components/app/page-header"
import { PostInternalNotes } from "@/components/app/post-internal-notes"
import { formatSchedule, formatScheduleTime } from "@/components/app/time"
import { StatusBadge } from "@/components/app/status-badge"
import { useAppContext } from "@/app/app-context"
import { t } from "@/lib/i18n"
import { deletePost, platformCaption } from "@/lib/socials-api"
import type { Partner, PostAsset, SocialPost } from "@/lib/socials-types"
import { cn } from "@/lib/utils"

const weekDays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

type CalendarViewMode = "month" | "week"

function visibleImages(assets: PostAsset[]) {
  return assets.filter((asset) => asset.asset_url.trim())
}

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
    <div className="space-y-6">
      <PageHeader
        title={routePartner ? `Lịch đăng bài ${routePartner.name}` : t(language, "postSchedule")}
        description={
          routePartner
            ? "Các bài viết mẫu dành riêng cho đối tác này."
            : t(language, "postScheduleHint")
        }
        action={
          isAdmin ? (
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link to="/admin/partners">Đối tác</Link>
              </Button>
              <Button asChild>
                <Link to="/admin/posts/new">{t(language, "createSamplePost")}</Link>
              </Button>
            </div>
          ) : null
        }
      />
      <ScheduleCalendar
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
  isAdmin,
  language,
  partners,
  reload,
  routePartner,
  posts,
}: {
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
      <Card>
        <CardHeader className="gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-5" />
              Lịch đăng bài
            </CardTitle>
            <CardDescription>
              {periodPostCount} bài trong {viewMode === "month" ? "tháng" : "tuần"} ·{" "}
              {draftPosts.length} {t(language, "draft").toLowerCase()} ·{" "}
              {unscheduledPosts.length} {t(language, "unscheduledSection").toLowerCase()}
            </CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <div className="inline-flex rounded-lg border bg-muted/30 p-0.5">
              <Button
                className="h-8 px-3"
                size="sm"
                type="button"
                variant={viewMode === "month" ? "default" : "ghost"}
                onClick={() => changeViewMode("month")}
              >
                {t(language, "calendarViewMonth")}
              </Button>
              <Button
                className="h-8 px-3"
                size="sm"
                type="button"
                variant={viewMode === "week" ? "default" : "ghost"}
                onClick={() => changeViewMode("week")}
              >
                {t(language, "calendarViewWeek")}
              </Button>
            </div>
            <Select value={partnerFilter} onValueChange={changePartnerFilter}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Lọc đối tác" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả đối tác</SelectItem>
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
                size="icon"
                variant="outline"
                type="button"
                onClick={() => shiftPeriod(-1)}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                className="min-w-36"
                variant="outline"
                type="button"
                onClick={goToCurrentPeriod}
              >
                {periodLabel}
              </Button>
              <Button
                size="icon"
                variant="outline"
                type="button"
                onClick={() => shiftPeriod(1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-7 rounded-lg border bg-muted/30 text-center text-xs font-medium text-muted-foreground">
            {weekDays.map((day) => (
              <div key={day} className="border-r px-2 py-2 last:border-r-0">
                {day}
              </div>
            ))}
          </div>

          <div
            className={cn(
              "grid grid-cols-1 gap-3 md:grid-cols-7 md:gap-0 md:overflow-hidden md:rounded-xl md:border",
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
                viewMode={viewMode}
                onSelectPost={setSelectedPost}
              />
            ))}
          </div>

          {draftPosts.length ? (
            <div className="rounded-xl border border-dashed border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
              <h3 className="font-heading text-base font-medium">{t(language, "draftsSection")}</h3>
              <p className="mb-3 text-sm text-muted-foreground">
                {t(language, "draftsSectionHint")}
              </p>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {draftPosts.map((post) => (
                  <CalendarPostButton
                    key={post.id}
                    language={language}
                    post={post}
                    onSelect={() => setSelectedPost(post)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {unscheduledPosts.length ? (
            <div className="rounded-xl border p-4">
              <h3 className="mb-3 font-heading text-base font-medium">
                {t(language, "unscheduledSection")}
              </h3>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {unscheduledPosts.map((post) => (
                  <CalendarPostButton
                    key={post.id}
                    language={language}
                    post={post}
                    onSelect={() => setSelectedPost(post)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {filteredPosts.length === 0 ? (
            <div className="rounded-xl border p-6 text-sm text-muted-foreground">
              {t(language, "noPosts")}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <PostPreviewDialog
        language={language}
        isAdmin={isAdmin}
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
  day,
  dayPosts,
  isOutsidePeriod,
  isToday,
  language,
  viewMode,
  onSelectPost,
}: {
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
        "flex min-h-32 flex-col border bg-background p-2 md:min-h-0 md:border-0 md:border-r md:border-b md:p-2 md:last:border-r-0",
        isWeekView ? "md:min-h-[min(58vh,24rem)]" : "md:h-36",
        isOutsidePeriod && "bg-muted/30 text-muted-foreground"
      )}
    >
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-full text-sm font-medium",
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
          "min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pr-0.5",
          isWeekView ? "max-h-64 md:max-h-none" : "max-h-48 md:max-h-none"
        )}
      >
        {dayPosts.map((post) => (
          <CalendarPostButton
            key={post.id}
            compact
            language={language}
            post={post}
            onSelect={() => onSelectPost(post)}
          />
        ))}
      </div>
    </div>
  )
}

function CalendarPostButton({
  language,
  post,
  compact = false,
  onSelect,
}: {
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
  const hasImages = visibleImages(post.assets).length > 0
  const notePreview = post.internal_notes?.trim()

  if (compact) {
    return (
      <button
        className="group w-full rounded-md border bg-card px-2 py-1.5 text-left shadow-sm transition hover:border-primary/50 hover:bg-muted/50"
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
          <StatusBadge status={post.status} language={language} />
          {post.published_url ? <PublishedBadge post={post} compact /> : null}
          {!hasImages ? (
            <Badge className="h-5 px-1.5 text-[10px]" variant="secondary">
              {t(language, "noImagesYet")}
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
      className="group w-full rounded-lg border bg-card p-2 text-left shadow-sm transition hover:border-primary/50 hover:bg-muted/50"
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
        {post.published_url ? <PublishedBadge post={post} compact /> : null}
        <StatusBadge status={post.status} language={language} />
        {!hasImages ? (
          <Badge variant="secondary">{t(language, "noImagesYet")}</Badge>
        ) : null}
        {partners ? (
          <Badge variant="secondary">{partners}</Badge>
        ) : null}
      </div>
    </button>
  )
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
    <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600" asChild>
      <a
        href={post.published_url}
        rel="noreferrer"
        target="_blank"
        onClick={(event) => event.stopPropagation()}
      >
        Đã đăng
        {compact ? null : <ExternalLink className="size-3" />}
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
  isAdmin,
  language,
  post,
  onDeleted,
  onOpenChange,
}: {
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

  return (
    <Dialog open={Boolean(post)} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b px-4 py-4 pr-12">
          <DialogTitle>{post.title}</DialogTitle>
          <DialogDescription>{formatSchedule(post.scheduled_at)}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto p-4">
          <PostInternalNotes language={language} notes={post.internal_notes} />
          <ScheduledPostCard language={language} post={post} compact />
        </div>
        <DialogFooter className="mx-0 mb-0 flex-wrap gap-2 rounded-none bg-background/95 p-3">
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
            <Link to={`/posts/${post.id}`}>Xem trang bài viết</Link>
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

export function ScheduledPostCard({
  language,
  post,
  compact = false,
  downloadableImages = false,
  showMeta = true,
  showEdit = false,
}: {
  language: "vi" | "en"
  post: SocialPost
  compact?: boolean
  downloadableImages?: boolean
  showMeta?: boolean
  showEdit?: boolean
}) {
  const platform = post.platforms[0]
  const caption = selectedPlatformCaption(post) || t(language, "emptyContent")
  const images = visibleImages(post.assets)
  const partner = post.visibility[0]?.partner ?? null
  const hasImages = images.length > 0

  return (
    <Card className={cn(compact && "py-0 ring-0")}>
      <CardContent className={cn("space-y-4 pt-6", compact && "px-0 pt-0")}>
        {showMeta ? (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {post.published_url ? <PublishedBadge post={post} /> : null}
              <StatusBadge status={post.status} language={language} />
              {!hasImages ? (
                <Badge variant="secondary">{t(language, "noImagesYet")}</Badge>
              ) : null}
              <Badge variant="outline">{formatSchedule(post.scheduled_at)}</Badge>
              {platform ? <Badge variant="outline">{platform.name}</Badge> : null}
              {post.visibility.map((entry) => (
                <Badge key={entry.partner_id} className="gap-1.5 pl-1" variant="secondary">
                  {entry.partner ? <PartnerLogo partner={entry.partner} size="sm" /> : null}
                  {t(language, "sendToPartners")}: {entry.partner?.name ?? entry.partner_id.slice(0, 6)}
                </Badge>
              ))}
            </div>
            {showEdit && !compact ? (
              <Button asChild size="sm" variant="outline">
                <Link to={`/admin/posts/${post.id}`}>{t(language, "edit")}</Link>
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className={cn("rounded-xl bg-[#f0f2f5] p-4", !showMeta && "rounded-none p-0")}>
          <div className="mx-auto max-w-[560px]">
            {platform?.platform_key === "linkedin" ? (
              <LinkedInFeedPost
                caption={caption}
                downloadableImages={downloadableImages}
                images={images}
                partner={partner}
              />
            ) : platform?.platform_key === "x" ? (
              <XFeedPost
                caption={caption}
                downloadableImages={downloadableImages}
                images={images}
                partner={partner}
              />
            ) : (
              <FacebookFeedPost
                caption={caption}
                downloadableImages={downloadableImages}
                images={images}
                partner={partner}
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function FacebookFeedPost({
  caption,
  downloadableImages = false,
  images,
  partner,
}: {
  caption: string
  downloadableImages?: boolean
  images: PostAsset[]
  partner: Partner | null
}) {
  const displayName = partner?.name ?? "UniHackfest"
  const fallback = displayName.slice(0, 1).toUpperCase()

  return (
    <article className="overflow-hidden rounded-lg bg-white text-[#050505] shadow-sm ring-1 ring-black/10">
      <header className="flex items-center gap-3 px-4 pt-4">
        {partner?.logo_url ? (
          <img
            alt={displayName}
            className="size-10 shrink-0 rounded-full object-cover"
            src={partner.logo_url}
          />
        ) : (
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1877f2] text-lg font-bold text-white">
            {fallback}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-5">{displayName}</p>
          <p className="text-[13px] leading-4 text-[#65676b]">Just now · Public</p>
        </div>
        <button className="grid size-9 place-items-center rounded-full text-[#65676b] hover:bg-[#f0f2f5]" type="button">
          <MoreHorizontal className="size-5" />
        </button>
      </header>

      <p className="whitespace-pre-wrap px-4 py-3 text-[15px] leading-5">{caption}</p>
      <FacebookImageGrid downloadable={downloadableImages} images={images} />

      <footer className="px-4 pb-2">
        <div className="flex items-center justify-between border-b border-[#ced0d4] py-2 text-[13px] text-[#65676b]">
          <span className="inline-flex items-center gap-1">
            <span className="grid size-5 place-items-center rounded-full bg-[#1877f2] text-[10px] text-white">
              <ThumbsUp className="size-3" />
            </span>
            128
          </span>
          <span>12 comments · 4 shares</span>
        </div>
        <div className="grid grid-cols-3 py-1 text-[15px] font-semibold text-[#65676b]">
          <button className="flex h-9 items-center justify-center gap-2 rounded-md hover:bg-[#f0f2f5]" type="button">
            <ThumbsUp className="size-5" />
            Like
          </button>
          <button className="flex h-9 items-center justify-center gap-2 rounded-md hover:bg-[#f0f2f5]" type="button">
            <MessageCircle className="size-5" />
            Comment
          </button>
          <button className="flex h-9 items-center justify-center gap-2 rounded-md hover:bg-[#f0f2f5]" type="button">
            <Share2 className="size-5" />
            Share
          </button>
        </div>
      </footer>
    </article>
  )
}

function FacebookImageGrid({
  downloadable = false,
  images,
}: {
  downloadable?: boolean
  images: PostAsset[]
}) {
  const visible = images.slice(0, 4)

  if (visible.length === 0) return null

  if (visible.length === 1) {
    const image = (
      <img
        className={cn(
          "max-h-[520px] w-full border-y border-[#ced0d4] object-cover",
          downloadable && "cursor-pointer"
        )}
        src={visible[0].asset_url}
      />
    )

    return downloadable ? (
      <a
        aria-label="Tải ảnh bài viết"
        className="block"
        download
        href={visible[0].asset_url}
        rel="noreferrer"
        target="_blank"
      >
        {image}
      </a>
    ) : (
      image
    )
  }

  return (
    <div className="grid grid-cols-2 gap-0.5 border-y border-[#ced0d4] bg-[#ced0d4]">
      {visible.map((asset, index) => (
        <a
          key={asset.id ?? asset.asset_url}
          aria-label={`Tải ảnh bài viết ${index + 1}`}
          className={cn("relative block", downloadable && "cursor-pointer")}
          download
          href={asset.asset_url}
          rel="noreferrer"
          target="_blank"
          onClick={(event) => {
            if (!downloadable) event.preventDefault()
          }}
        >
          <img className="aspect-square w-full object-cover" src={asset.asset_url} />
          {index === 3 && images.length > 4 ? (
            <div className="absolute inset-0 grid place-items-center bg-black/45 text-3xl font-semibold text-white">
              +{images.length - 4}
            </div>
          ) : null}
        </a>
      ))}
    </div>
  )
}

function LinkedInFeedPost({
  caption,
  downloadableImages = false,
  images,
  partner,
}: {
  caption: string
  downloadableImages?: boolean
  images: PostAsset[]
  partner: Partner | null
}) {
  const displayName = partner?.name ?? "UniHackfest"
  const fallback = displayName.slice(0, 2).toUpperCase()

  return (
    <article className="overflow-hidden rounded-lg bg-white text-[#191919] shadow-sm ring-1 ring-black/10">
      <header className="flex items-start gap-3 px-4 pt-4">
        {partner?.logo_url ? (
          <img
            alt={displayName}
            className="size-12 shrink-0 rounded object-cover"
            src={partner.logo_url}
          />
        ) : (
          <div className="grid size-12 shrink-0 place-items-center rounded bg-[#0a66c2] text-sm font-bold text-white">
            {fallback}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{displayName}</p>
          <p className="text-xs text-[#666]">Vietnam's student hackathon · Just now</p>
        </div>
        <MoreHorizontal className="size-5 text-[#666]" />
      </header>
      <p className="whitespace-pre-wrap px-4 py-3 text-sm leading-5">{caption}</p>
      <FacebookImageGrid downloadable={downloadableImages} images={images} />
      <footer className="grid grid-cols-4 border-t px-2 py-1 text-sm font-semibold text-[#666]">
        {["Like", "Comment", "Repost", "Send"].map((item) => (
          <button key={item} className="h-9 rounded hover:bg-muted" type="button">
            {item}
          </button>
        ))}
      </footer>
    </article>
  )
}

function XFeedPost({
  caption,
  downloadableImages = false,
  images,
  partner,
}: {
  caption: string
  downloadableImages?: boolean
  images: PostAsset[]
  partner: Partner | null
}) {
  const displayName = partner?.name ?? "UniHackfest"
  const fallback = displayName.slice(0, 1).toUpperCase()

  return (
    <article className="rounded-2xl bg-white p-4 text-[#0f1419] shadow-sm ring-1 ring-black/10">
      <header className="flex items-start gap-3">
        {partner?.logo_url ? (
          <img
            alt={displayName}
            className="size-10 shrink-0 rounded-full object-cover"
            src={partner.logo_url}
          />
        ) : (
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-black text-sm font-bold text-white">
            {fallback}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            {displayName} <span className="font-normal text-[#536471]">· now</span>
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[15px] leading-5">{caption}</p>
          {images.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-2xl border border-[#cfd9de]">
              <FacebookImageGrid downloadable={downloadableImages} images={images} />
            </div>
          ) : null}
          <div className="mt-3 flex max-w-sm justify-between text-[#536471]">
            <MessageCircle className="size-5" />
            <Share2 className="size-5" />
            <ThumbsUp className="size-5" />
            <Send className="size-5" />
          </div>
        </div>
      </header>
    </article>
  )
}
