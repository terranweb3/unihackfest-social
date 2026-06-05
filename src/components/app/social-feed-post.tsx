import type { ReactNode } from "react"
import {
  ExternalLink,
  MessageCircle,
  MoreHorizontal,
  Play,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react"

import { parseVideoEmbed } from "@/lib/post-media"
import { t } from "@/lib/i18n"
import type { Language, Partner, PostAsset } from "@/lib/socials-types"
import { cn } from "@/lib/utils"

export function PartnerAvatar({
  partner,
  size = "md",
  shape = "circle",
}: {
  partner: Pick<Partner, "name" | "logo_url"> | null
  size?: "sm" | "md"
  shape?: "circle" | "rounded"
}) {
  const displayName = partner?.name ?? "Corelia"
  const fallback = displayName.slice(0, 1).toUpperCase()
  const className = size === "sm" ? "size-8 text-[10px]" : "size-10 text-xs"
  const radiusClass = shape === "circle" ? "rounded-full" : "rounded-md"

  if (partner?.logo_url) {
    return (
      <img
        alt={displayName}
        className={cn(className, "shrink-0 object-cover", radiusClass)}
        src={partner.logo_url}
      />
    )
  }

  return (
    <span
      className={cn(
        className,
        "grid shrink-0 place-items-center bg-[#1877f2] font-semibold text-white",
        radiusClass
      )}
    >
      {fallback}
    </span>
  )
}

export function SocialFeedVideoBlock({
  videos,
  maxHeight = "max-h-[420px]",
}: {
  videos: PostAsset[]
  maxHeight?: string
}) {
  const visible = videos.filter((asset) => asset.asset_url.trim())
  if (visible.length === 0) return null

  return (
    <div className="space-y-2 border-y border-[#ced0d4] bg-black/[0.03] py-2">
      {visible.map((asset) => {
        const parsed = parseVideoEmbed(asset.asset_url)
        if (!parsed) return null

        if (parsed.embedUrl && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(parsed.watchUrl)) {
          return (
            <video
              key={asset.id ?? asset.asset_url}
              className={cn("w-full bg-black object-contain", maxHeight)}
              controls
              playsInline
              preload="metadata"
              src={parsed.embedUrl}
            />
          )
        }

        if (parsed.embedUrl) {
          return (
            <div
              key={asset.id ?? asset.asset_url}
              className={cn("relative aspect-video w-full bg-black", maxHeight)}
            >
              <iframe
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 size-full border-0"
                src={parsed.embedUrl}
                title={parsed.provider}
              />
            </div>
          )
        }

        return (
          <a
            key={asset.id ?? asset.asset_url}
            className="mx-3 flex items-center gap-3 rounded-lg border border-[#ced0d4] bg-white p-3 transition hover:bg-[#f0f2f5]"
            href={parsed.watchUrl}
            rel="noreferrer"
            target="_blank"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1877f2]/10 text-[#1877f2]">
              <Play className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{parsed.provider}</span>
              <span className="block truncate text-xs text-[#65676b]">
                {parsed.watchUrl}
              </span>
            </span>
            <ExternalLink className="size-4 shrink-0 text-[#65676b]" />
          </a>
        )
      })}
    </div>
  )
}

export function SocialFeedImageGrid({
  downloadable = false,
  images,
  language = "vi",
  maxHeight = "max-h-[420px]",
}: {
  downloadable?: boolean
  images: PostAsset[]
  language?: Language
  maxHeight?: string
}) {
  const visible = images.filter((asset) => asset.asset_url.trim()).slice(0, 4)
  if (visible.length === 0) return null

  if (visible.length === 1) {
    const image = (
      <img
        alt=""
        className={cn(
          "w-full border-y border-[#ced0d4] object-cover",
          maxHeight,
          downloadable && "cursor-pointer"
        )}
        src={visible[0].asset_url}
      />
    )

    return downloadable ? (
      <a
        aria-label={t(language, "downloadPostImage")}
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
    <div className="grid grid-cols-2 gap-px border-y border-[#ced0d4] bg-[#ced0d4]">
      {visible.map((asset, index) => (
        <a
          key={asset.id ?? asset.asset_url}
          aria-label={`${t(language, "downloadPostImage")} ${index + 1}`}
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
            <div className="absolute inset-0 grid place-items-center bg-black/45 text-2xl font-semibold text-white">
              +{images.length - 4}
            </div>
          ) : null}
        </a>
      ))}
    </div>
  )
}

type FeedPostProps = {
  caption: string
  downloadableImages?: boolean
  images: PostAsset[]
  language?: Language
  videos?: PostAsset[]
  partner: Partner | null
  showChrome?: boolean
}

function SocialFeedMedia({
  downloadableImages = false,
  images,
  language = "vi",
  maxHeight,
  videos = [],
}: {
  downloadableImages?: boolean
  images: PostAsset[]
  language?: Language
  maxHeight?: string
  videos?: PostAsset[]
}) {
  return (
    <>
      <SocialFeedVideoBlock maxHeight={maxHeight} videos={videos} />
      <SocialFeedImageGrid
        downloadable={downloadableImages}
        images={images}
        language={language}
        maxHeight={maxHeight}
      />
    </>
  )
}

export function FacebookFeedPost({
  caption,
  downloadableImages = false,
  images,
  language = "vi",
  videos = [],
  partner,
  showChrome = true,
}: FeedPostProps) {
  const displayName = partner?.name ?? "Corelia"

  return (
    <article className="overflow-hidden rounded-lg bg-white text-[#050505] shadow-sm ring-1 ring-black/[0.08]">
      <header className="flex items-center gap-2 px-3 pt-3 pb-0">
        <PartnerAvatar partner={partner} shape="circle" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-5">{displayName}</p>
          <p className="text-[13px] leading-4 text-[#65676b]">
            {t(language, "justNow")} · {t(language, "publicAudience")}
          </p>
        </div>
        <button
          className="grid size-8 shrink-0 place-items-center rounded-full text-[#65676b] hover:bg-[#f0f2f5]"
          type="button"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </header>

      <p className="whitespace-pre-wrap px-3 pt-2 pb-1 text-[15px] leading-[1.3333]">
        {caption}
      </p>
      <SocialFeedMedia
        downloadableImages={downloadableImages}
        images={images}
        language={language}
        videos={videos}
      />

      {showChrome ? (
        <footer className="px-3 pb-2 pt-1">
          <div className="flex items-center justify-between border-b border-[#ced0d4] py-1.5 text-[13px] text-[#65676b]">
            <span className="inline-flex items-center gap-1">
              <span className="grid size-4 place-items-center rounded-full bg-[#1877f2] text-[9px] text-white">
                <ThumbsUp className="size-2.5" />
              </span>
              128
            </span>
            <span>{t(language, "commentsCount")}</span>
          </div>
          <div className="grid grid-cols-3 text-[13px] font-semibold text-[#65676b]">
            {[
              { icon: ThumbsUp, label: t(language, "like") },
              { icon: MessageCircle, label: t(language, "comment") },
              { icon: Share2, label: t(language, "share") },
            ].map(({ icon: Icon, label }) => (
              <button
                key={label}
                className="flex h-8 items-center justify-center gap-1.5 rounded-md hover:bg-[#f0f2f5]"
                type="button"
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </footer>
      ) : null}
    </article>
  )
}

export function LinkedInFeedPost({
  caption,
  downloadableImages = false,
  images,
  language = "vi",
  videos = [],
  partner,
  showChrome = true,
}: FeedPostProps) {
  const displayName = partner?.name ?? "Corelia"
  const fallback = displayName.slice(0, 2).toUpperCase()

  return (
    <article className="overflow-hidden rounded-lg bg-white text-[#191919] shadow-sm ring-1 ring-black/[0.08]">
      <header className="flex items-start gap-2 px-3 pt-3 pb-0">
        {partner?.logo_url ? (
          <img
            alt={displayName}
            className="size-10 shrink-0 rounded-sm object-cover"
            src={partner.logo_url}
          />
        ) : (
          <div className="grid size-10 shrink-0 place-items-center rounded-sm bg-[#0a66c2] text-xs font-bold text-white">
            {fallback}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-5">{displayName}</p>
          <p className="text-xs leading-4 text-[#666]">
            Corelia · {t(language, "justNow")}
          </p>
        </div>
        <MoreHorizontal className="size-4 shrink-0 text-[#666]" />
      </header>
      <p className="whitespace-pre-wrap px-3 pt-2 pb-1 text-sm leading-[1.4]">{caption}</p>
      <SocialFeedMedia
        downloadableImages={downloadableImages}
        images={images}
        language={language}
        maxHeight="max-h-[360px]"
        videos={videos}
      />
      {showChrome ? (
        <footer className="grid grid-cols-4 border-t border-[#e0e0e0] px-1 py-0.5 text-xs font-semibold text-[#666]">
          {["Like", "Comment", "Repost", "Send"].map((item) => (
            <button key={item} className="h-8 rounded hover:bg-[#f3f2ef]" type="button">
              {item}
            </button>
          ))}
        </footer>
      ) : null}
    </article>
  )
}

export function XFeedPost({
  caption,
  downloadableImages = false,
  images,
  language = "vi",
  videos = [],
  partner,
  showChrome = false,
}: FeedPostProps) {
  const displayName = partner?.name ?? "Corelia"

  return (
    <article className="rounded-xl bg-white px-3 py-2.5 text-[#0f1419] shadow-sm ring-1 ring-black/[0.08]">
      <header className="flex items-start gap-2">
        <PartnerAvatar partner={partner} shape="circle" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-5">
            <span className="font-bold">{displayName}</span>
            <span className="font-normal text-[#536471]">
              {" "}
              · {t(language, "now")}
            </span>
          </p>
          <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-5">{caption}</p>
          {images.length > 0 || videos.length > 0 ? (
            <div className="mt-2 overflow-hidden rounded-xl border border-[#cfd9de]">
              <SocialFeedMedia
                downloadableImages={downloadableImages}
                images={images}
                language={language}
                videos={videos}
              />
            </div>
          ) : null}
          {showChrome ? (
            <div className="mt-2 flex max-w-xs justify-between text-[#536471]">
              <MessageCircle className="size-4" />
              <Share2 className="size-4" />
              <ThumbsUp className="size-4" />
              <Send className="size-4" />
            </div>
          ) : null}
        </div>
      </header>
    </article>
  )
}

export function PlatformFeedPost({
  platformKey,
  caption,
  downloadableImages = false,
  images,
  language = "vi",
  videos = [],
  partner,
  showChrome = false,
}: FeedPostProps & { platformKey?: string }) {
  if (platformKey === "linkedin") {
    return (
      <LinkedInFeedPost
        caption={caption}
        downloadableImages={downloadableImages}
        images={images}
        language={language}
        videos={videos}
        partner={partner}
        showChrome={showChrome}
      />
    )
  }

  if (platformKey === "x") {
    return (
      <XFeedPost
        caption={caption}
        downloadableImages={downloadableImages}
        images={images}
        language={language}
        videos={videos}
        partner={partner}
        showChrome={showChrome}
      />
    )
  }

  return (
    <FacebookFeedPost
      caption={caption}
      downloadableImages={downloadableImages}
      images={images}
      language={language}
      videos={videos}
      partner={partner}
      showChrome={showChrome}
    />
  )
}

export function SocialFeedCanvas({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("rounded-lg bg-[#f0f2f5] p-2", className)}>
      <div className="mx-auto w-full max-w-[560px] lg:max-w-none">{children}</div>
    </div>
  )
}
