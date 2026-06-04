import type { AssetType, PostAsset } from "@/lib/socials-types"

export type ParsedVideo = {
  watchUrl: string
  embedUrl: string | null
  provider: string
  thumbnailUrl: string | null
}

const videoHostPatterns = [
  /youtube\.com|youtu\.be/i,
  /vimeo\.com/i,
  /facebook\.com|fb\.watch/i,
  /tiktok\.com/i,
  /drive\.google\.com/i,
  /\.(mp4|webm|mov|m4v)(\?|$)/i,
]

export function isVideoUrl(url: string) {
  const trimmed = url.trim()
  if (!trimmed) return false

  try {
    const parsed = new URL(trimmed)
    if (!["http:", "https:"].includes(parsed.protocol)) return false
    return videoHostPatterns.some((pattern) => pattern.test(trimmed))
  } catch {
    return false
  }
}

export function normalizeAssetType(asset: PostAsset): AssetType {
  if (asset.asset_type === "video" || asset.asset_type === "image") {
    return asset.asset_type
  }
  return isVideoUrl(asset.asset_url) ? "video" : "image"
}

export function splitPostAssets(assets: PostAsset[]) {
  const visible = assets.filter((asset) => asset.asset_url.trim())
  const images = visible.filter((asset) => normalizeAssetType(asset) === "image")
  const videos = visible.filter((asset) => normalizeAssetType(asset) === "video")

  return {
    images,
    videos,
    hasMedia: visible.length > 0,
    hasImages: images.length > 0,
    hasVideos: videos.length > 0,
  }
}

function youtubeId(url: string) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === "youtu.be") {
      return parsed.pathname.slice(1).split("/")[0] || null
    }
    if (parsed.pathname.startsWith("/shorts/")) {
      return parsed.pathname.split("/")[2] || null
    }
    return parsed.searchParams.get("v") || parsed.pathname.split("/").pop() || null
  } catch {
    return null
  }
}

function vimeoId(url: string) {
  try {
    const match = new URL(url).pathname.match(/\/(\d+)/)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

export function parseVideoEmbed(url: string): ParsedVideo | null {
  const trimmed = url.trim()
  if (!trimmed) return null

  let watchUrl = trimmed
  try {
    watchUrl = new URL(trimmed).toString()
  } catch {
    return null
  }

  const youtube = youtubeId(watchUrl)
  if (youtube) {
    return {
      watchUrl,
      embedUrl: `https://www.youtube.com/embed/${youtube}`,
      provider: "YouTube",
      thumbnailUrl: `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg`,
    }
  }

  const vimeo = vimeoId(watchUrl)
  if (vimeo) {
    return {
      watchUrl,
      embedUrl: `https://player.vimeo.com/video/${vimeo}`,
      provider: "Vimeo",
      thumbnailUrl: null,
    }
  }

  if (/facebook\.com|fb\.watch/i.test(watchUrl)) {
    return {
      watchUrl,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(watchUrl)}&show_text=false`,
      provider: "Facebook",
      thumbnailUrl: null,
    }
  }

  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(watchUrl)) {
    return {
      watchUrl,
      embedUrl: watchUrl,
      provider: "Video",
      thumbnailUrl: null,
    }
  }

  if (isVideoUrl(watchUrl)) {
    return {
      watchUrl,
      embedUrl: null,
      provider: /tiktok\.com/i.test(watchUrl)
        ? "TikTok"
        : /drive\.google\.com/i.test(watchUrl)
          ? "Google Drive"
          : "Video",
      thumbnailUrl: null,
    }
  }

  return null
}

export function withNormalizedAssetType(asset: PostAsset): PostAsset {
  return {
    ...asset,
    asset_type: normalizeAssetType(asset),
  }
}
