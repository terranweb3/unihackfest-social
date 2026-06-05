import { useState } from "react"
import { Check, Copy, Download } from "lucide-react"
import { useParams, useSearchParams } from "react-router-dom"

import { useAppContext } from "@/app/app-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { platformCaption } from "@/lib/socials-api"
import { splitPostAssets } from "@/lib/post-media"
import { ScheduledPostCard } from "@/pages/calendar-page"
import { t } from "@/lib/i18n"

function postCaption(post: Parameters<typeof ScheduledPostCard>[0]["post"]) {
  const platformKey = post.platforms[0]?.platform_key ?? ""
  return platformCaption(post.platform_content, platformKey) || post.content_vi || post.content_en
}

function imageFileName(postTitle: string, index: number, url: string) {
  const extension = url.split("?")[0].split(".").pop()?.slice(0, 8) || "jpg"
  const name = postTitle
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

  return `${name || "post"}-${index + 1}.${extension}`
}

export function PublicPostPage() {
  const { postId } = useParams()
  const [searchParams] = useSearchParams()
  const { data, language } = useAppContext()
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const post = data.posts.find((item) => item.id === postId)

  if (!post) {
    return (
      <section className="grid min-h-svh place-items-center px-4 text-center">
        <p className="text-sm text-muted-foreground">{t(language, "postNotFound")}</p>
      </section>
    )
  }

  const currentPost = post
  const caption = postCaption(currentPost)
  const { images, videos } = splitPostAssets(currentPost.assets)
  const partnerSlug = searchParams.get("partner")
  const activeVisibility = partnerSlug
    ? currentPost.visibility.find((entry) => entry.partner?.slug === partnerSlug)
    : null

  async function copyContent() {
    await navigator.clipboard.writeText(caption)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  async function downloadImage(index: number) {
    const image = images[index]
    if (!image) return

    setDownloading(true)
    try {
      const response = await fetch(image.asset_url)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = imageFileName(currentPost.title, index, image.asset_url)
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="mx-auto grid min-h-svh max-w-[520px] place-items-center px-3 py-4">
      <div className="w-full space-y-2">
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={copyContent}>
            {copied ? <Check /> : <Copy />}
            {copied ? t(language, "copied") : t(language, "copyContent")}
          </Button>
          {images.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={downloading}
              onClick={() => downloadImage(0)}
            >
              <Download />
              {images.length > 1
                ? t(language, "downloadFirstImage")
                : t(language, "downloadImage")}
            </Button>
          ) : null}
          {videos[0] ? (
            <Button asChild type="button" variant="outline">
              <a href={videos[0].asset_url} rel="noreferrer" target="_blank">
                {t(language, "openVideo")}
              </a>
            </Button>
          ) : null}
        </div>
        {activeVisibility ? (
          <div className="flex flex-wrap items-center gap-1 rounded-md border bg-background px-2.5 py-2 text-sm">
            <span className="font-medium">{activeVisibility.partner?.name}</span>
            <Badge variant="secondary">
              {t(language, `review_${activeVisibility.review_status}`)}
            </Badge>
            {activeVisibility.cross_mkt_required ? (
              <Badge variant={activeVisibility.cross_mkt_done_at ? "default" : "outline"}>
                {activeVisibility.cross_mkt_done_at
                  ? t(language, "crossMktPinged")
                  : t(language, "crossMktRequired")}
              </Badge>
            ) : null}
            {activeVisibility.review_note ? (
              <span className="basis-full text-muted-foreground">
                {activeVisibility.review_note}
              </span>
            ) : null}
          </div>
        ) : null}
        <ScheduledPostCard
          activePartnerId={activeVisibility?.partner_id}
          compact
          downloadableImages
          language={language}
          post={currentPost}
          showMeta={false}
          showPlatformLabel
        />
      </div>
    </section>
  )
}
