import { supabase } from "@/lib/supabase"
import { isVideoUrl } from "@/lib/post-media"
import { t } from "@/lib/i18n"
import type {
  AppData,
  AdminCreateUserInput,
  AppRole,
  Language,
  Partner,
  PartnerMembership,
  PartnerRoleLabel,
  Platform,
  PlatformContent,
  PostAsset,
  PostFormState,
  Profile,
  SocialPost,
} from "@/lib/socials-types"

type RawPost = Omit<
  SocialPost,
  "platforms" | "visibility" | "assets"
> & {
  post_platforms?: Array<{ platforms: Platform | null }>
  post_partner_visibility?: Array<{
    partner_id: string
    can_edit_draft: boolean
    published_url: string | null
    published_at: string | null
    review_status: SocialPost["visibility"][number]["review_status"]
    review_note: string | null
    reviewed_at: string | null
    cross_mkt_required: boolean
    cross_mkt_done_at: string | null
    partners: Partner | null
  }>
  post_assets?: PostAsset[]
}

type PublicRawPost = Pick<
  SocialPost,
  | "id"
  | "title"
  | "content_vi"
  | "content_en"
  | "platform_content"
  | "post_kind"
  | "reshare_url"
  | "status"
  | "scheduled_at"
  | "published_url"
  | "published_at"
  | "timezone"
  | "created_at"
  | "updated_at"
> & {
  post_platforms?: Array<{ platforms: Platform | null }>
  post_partner_visibility?: Array<{
    partner_id: string
    can_edit_draft: boolean
    published_url: string | null
    published_at: string | null
    review_status: SocialPost["visibility"][number]["review_status"]
    review_note: string | null
    reviewed_at: string | null
    cross_mkt_required: boolean
    cross_mkt_done_at: string | null
    partners: Pick<Partner, "id" | "name" | "slug" | "logo_url"> | null
  }>
  post_assets?: PostAsset[]
}

const postImagesBucket = "post-images"
const partnerLogosBucket = "partner-logos"

function client() {
  if (!supabase) {
    throw new Error("Supabase is not configured")
  }

  return supabase
}

export function toUtcFromLocal(localValue: string) {
  if (!localValue) return null

  const local = new Date(localValue)
  if (Number.isNaN(local.getTime())) return null

  return local.toISOString()
}

function normalizeContactEmails(value: string | null | undefined) {
  return (value ?? "")
    .split(/[\n,;]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function mergeContactEmails(
  existing: string | null | undefined,
  incoming: string | null | undefined
) {
  return Array.from(new Set([...normalizeContactEmails(existing), ...normalizeContactEmails(incoming)])).join("\n")
}

function normalizePlatformContent(value: unknown): PlatformContent {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([platformKey, content]) => [
      platformKey,
      {
        caption:
          content && typeof content === "object" && "caption" in content
            ? String((content as { caption?: unknown }).caption ?? "")
            : "",
      },
    ])
  )
}

export function platformCaption(
  platformContent: PlatformContent,
  platformKey: string
) {
  return platformContent[platformKey]?.caption ?? ""
}

function storageSafeName(value: string) {
  const clean = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")

  return clean || "image"
}

export function toLocalScheduleValue(isoValue: string | null) {
  if (!isoValue) return ""

  const date = new Date(isoValue)
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60 * 1000)
  return local.toISOString().slice(0, 16)
}

export function splitScheduleLocal(localValue: string) {
  if (!localValue) return { date: "", time: "" }

  const [date, timePart] = localValue.split("T")
  return { date: date ?? "", time: (timePart ?? "").slice(0, 5) }
}

export function joinScheduleLocal(date: string, time: string) {
  if (!date) return ""
  return `${date}T${time || "09:00"}`
}

export function emptyPostForm(): PostFormState {
  return {
    title: "",
    internal_notes: "",
    platform_id: "",
    platform_key: "",
    platform_content: {},
    post_kind: "original",
    reshare_url: "",
    status: "draft",
    scheduled_local: "",
    published_url: "",
    published_at: "",
    partner_ids: [],
    partner_review: {},
    assets: [
      { asset_url: "", asset_type: "image", description: "", note: "", sort_order: 0 },
    ],
  }
}

export function postToForm(post: SocialPost): PostFormState {
  const platform = post.platforms[0]
  const platformContent = normalizePlatformContent(post.platform_content)
  const fallbackCaption = post.content_vi || post.content_en
  const partnerIds = post.visibility.map((entry) => entry.partner_id)

  if (platform && fallbackCaption && !platformContent[platform.platform_key]?.caption) {
    platformContent[platform.platform_key] = { caption: fallbackCaption }
  }

  return {
    id: post.id,
    title: post.title,
    internal_notes: post.internal_notes ?? "",
    platform_id: platform?.id ?? "",
    platform_key: platform?.platform_key ?? "",
    platform_content: platformContent,
    post_kind: "original",
    reshare_url: "",
    status: post.status,
    scheduled_local: toLocalScheduleValue(post.scheduled_at),
    published_url: post.published_url ?? "",
    published_at: post.published_at ?? "",
    partner_ids: partnerIds,
    partner_review: Object.fromEntries(
      post.visibility.map((entry) => [
        entry.partner_id,
        {
          review_status: entry.review_status ?? "pending",
          review_note: entry.review_note ?? "",
          reviewed_at: entry.reviewed_at ?? "",
          cross_mkt_required: Boolean(entry.cross_mkt_required),
          cross_mkt_done_at: entry.cross_mkt_done_at ?? "",
        },
      ])
    ),
    assets:
      post.assets.length > 0
        ? post.assets.map((asset, index) => ({
            ...asset,
            asset_type: asset.asset_type === "video" ? "video" : "image",
            description: asset.description ?? "",
            note: asset.note ?? "",
            sort_order: index,
          }))
        : [
            {
              asset_url: "",
              asset_type: "image",
              description: "",
              note: "",
              sort_order: 0,
            },
          ],
  }
}

function normalizePost(post: RawPost | PublicRawPost): SocialPost {
  return {
    ...post,
    internal_notes: "internal_notes" in post ? post.internal_notes : null,
    created_by: "created_by" in post ? post.created_by : null,
    updated_by: "updated_by" in post ? post.updated_by : null,
    post_kind: post.post_kind ?? "original",
    reshare_url: post.reshare_url ?? null,
    platforms:
      post.post_platforms
        ?.map((entry) => entry.platforms)
        .filter((platform): platform is Platform => Boolean(platform)) ?? [],
    visibility:
      post.post_partner_visibility?.map((entry) => ({
        partner_id: entry.partner_id,
        can_edit_draft: entry.can_edit_draft,
        published_url: entry.published_url ?? null,
        published_at: entry.published_at ?? null,
        review_status: entry.review_status ?? "pending",
        review_note: entry.review_note ?? null,
        reviewed_at: entry.reviewed_at ?? null,
        cross_mkt_required: Boolean(entry.cross_mkt_required),
        cross_mkt_done_at: entry.cross_mkt_done_at ?? null,
        partner: entry.partners
          ? {
              id: entry.partners.id,
              name: entry.partners.name,
              slug: entry.partners.slug,
              logo_url: entry.partners.logo_url,
              contact_email: null,
              notes: null,
            }
          : undefined,
      })) ?? [],
    assets: (post.post_assets ?? []).map((asset) => ({
      ...asset,
      asset_type:
        asset.asset_type === "video" || isVideoUrl(asset.asset_url) ? "video" : "image",
    })),
  }
}

export async function loadPublicAppData(): Promise<AppData> {
  const db = client()
  const [partnersResult, platformsResult, postsResult] = await Promise.all([
    db.from("partners").select("id, name, slug, logo_url").order("name"),
    db
      .from("platforms")
      .select("id, platform_key, name, is_preset, is_active")
      .eq("is_active", true)
      .order("is_preset", { ascending: false })
      .order("name"),
    db
      .from("posts")
      .select(
        "id, title, content_vi, content_en, platform_content, post_kind, reshare_url, status, scheduled_at, published_url, published_at, timezone, created_at, updated_at, post_platforms(platforms(id, platform_key, name, is_preset, is_active)), post_partner_visibility(partner_id, can_edit_draft, published_url, published_at, review_status, review_note, reviewed_at, cross_mkt_required, cross_mkt_done_at, partners(id, name, slug, logo_url)), post_assets(id, post_id, asset_url, description, note, sort_order, created_at, updated_at)"
      )
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .order("updated_at", { ascending: false }),
  ])

  const error =
    partnersResult.error ?? platformsResult.error ?? postsResult.error
  if (error) throw error

  return {
    profile: null,
    profiles: [],
    partners: ((partnersResult.data as Array<Pick<Partner, "id" | "name" | "slug" | "logo_url">> | null) ?? []).map(
      (partner) => ({
        ...partner,
        contact_email: null,
        notes: null,
      })
    ),
    roleLabels: [],
    memberships: [],
    platforms: (platformsResult.data as Platform[] | null) ?? [],
    posts: ((postsResult.data as PublicRawPost[] | null) ?? []).map(normalizePost),
  }
}

export async function loadAppData(): Promise<AppData> {
  const db = client()
  const {
    data: { user },
  } = await db.auth.getUser()

  if (!user) {
    return {
      profile: null,
      profiles: [],
      partners: [],
      roleLabels: [],
      memberships: [],
      platforms: [],
      posts: [],
    }
  }

  const [
    profileResult,
    profilesResult,
    partnersResult,
    labelsResult,
    membershipsResult,
    platformsResult,
    postsResult,
  ] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    db.from("profiles").select("*").order("email"),
    db.from("partners").select("*").order("name"),
    db.from("partner_role_labels").select("*").order("name_vi"),
    db.from("partner_memberships").select("*").order("created_at"),
    db.from("platforms").select("*").order("is_preset", { ascending: false }).order("name"),
    db
      .from("posts")
      .select(
        "*, post_platforms(platforms(*)), post_partner_visibility(partner_id, can_edit_draft, published_url, published_at, review_status, review_note, reviewed_at, cross_mkt_required, cross_mkt_done_at, partners(*)), post_assets(*)"
      )
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .order("updated_at", { ascending: false }),
  ])

  const results = [
    profileResult,
    profilesResult,
    partnersResult,
    labelsResult,
    membershipsResult,
    platformsResult,
    postsResult,
  ]

  const error = results.find((result) => result.error)?.error
  if (error) throw error

  return {
    profile: (profileResult.data as Profile | null) ?? null,
    profiles: (profilesResult.data as Profile[] | null) ?? [],
    partners: (partnersResult.data as Partner[] | null) ?? [],
    roleLabels: (labelsResult.data as PartnerRoleLabel[] | null) ?? [],
    memberships: (membershipsResult.data as PartnerMembership[] | null) ?? [],
    platforms: (platformsResult.data as Platform[] | null) ?? [],
    posts: ((postsResult.data as RawPost[] | null) ?? []).map(normalizePost),
  }
}

export async function savePost(
  form: PostFormState,
  isAdmin: boolean,
  language: Language = "vi"
) {
  const db = client()
  const {
    data: { user },
  } = await db.auth.getUser()
  const scheduledAt = toUtcFromLocal(form.scheduled_local)
  const partnerIds = form.partner_ids
  const publishedUrl = form.published_url.trim()
  const caption = platformCaption(form.platform_content, form.platform_key)
  const title = form.title.trim() || caption.slice(0, 72) || "Untitled post"
  const status = form.status === "scheduled" && scheduledAt ? "scheduled" : "draft"

  if (partnerIds.length === 0) {
    throw new Error(t(language, "chooseMentionedPartner"))
  }

  const postPayload = {
    title,
    content_vi: caption,
    content_en: "",
    platform_content: form.platform_content,
    post_kind: "original",
    reshare_url: null,
    internal_notes: form.internal_notes || null,
    status,
    scheduled_at: scheduledAt,
    published_url: publishedUrl || null,
    published_at: publishedUrl ? form.published_at || new Date().toISOString() : null,
    timezone: "Asia/Ho_Chi_Minh",
    updated_by: user?.id ?? null,
  }

  if (form.id) {
    const updatePayload = isAdmin
      ? postPayload
      : {
          content_vi: caption,
          content_en: "",
          platform_content: form.platform_content,
          internal_notes: form.internal_notes || null,
          updated_by: user?.id ?? null,
        }

    const { error } = await db.from("posts").update(updatePayload).eq("id", form.id)
    if (error) throw error

    if (isAdmin) {
      await replacePostRelations(form.id, { ...form, partner_ids: partnerIds })
    } else {
      await updatePartnerEditableAssets(form.id, form.assets)
    }

    return form.id
  }

  const { data, error } = await db
    .from("posts")
    .insert({ ...postPayload, created_by: user?.id ?? null })
    .select("id")
    .single()
  if (error) throw error

  await replacePostRelations(data.id as string, { ...form, partner_ids: partnerIds })
  return data.id as string
}

export async function deletePost(postId: string) {
  const db = client()
  const { error } = await db.from("posts").delete().eq("id", postId)
  if (error) throw error
}

export async function uploadPostImage(file: File) {
  const db = client()
  const extension = file.name.split(".").pop()
  const filename = storageSafeName(
    `${crypto.randomUUID()}-${file.name}${extension ? "" : ".jpg"}`
  )
  const path = `${new Date().toISOString().slice(0, 10)}/${filename}`
  const { error } = await db.storage
    .from(postImagesBucket)
    .upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type || "image/jpeg",
      upsert: false,
    })

  if (error) throw error

  const { data } = db.storage.from(postImagesBucket).getPublicUrl(path)
  return data.publicUrl
}

export async function uploadPartnerLogo(file: File) {
  const db = client()
  const extension = file.name.split(".").pop()
  const filename = storageSafeName(
    `${crypto.randomUUID()}-${file.name}${extension ? "" : ".png"}`
  )
  const path = `${new Date().toISOString().slice(0, 10)}/${filename}`
  const { error } = await db.storage
    .from(partnerLogosBucket)
    .upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type || "image/png",
      upsert: false,
    })

  if (error) throw error

  const { data } = db.storage.from(partnerLogosBucket).getPublicUrl(path)
  return data.publicUrl
}

async function replacePostRelations(postId: string, form: PostFormState) {
  const db = client()
  const [platformDelete, visibilityDelete, assetsDelete] = await Promise.all([
    db.from("post_platforms").delete().eq("post_id", postId),
    db.from("post_partner_visibility").delete().eq("post_id", postId),
    db.from("post_assets").delete().eq("post_id", postId),
  ])

  const deleteError =
    platformDelete.error ?? visibilityDelete.error ?? assetsDelete.error
  if (deleteError) throw deleteError

  const platformRows = form.platform_id
    ? [{ post_id: postId, platform_id: form.platform_id }]
    : []
  const visibilityRows = form.partner_ids.map((partnerId) => {
    const review = form.partner_review[partnerId]
    const reviewStatus = review?.review_status ?? "pending"
    const reviewedAt =
      reviewStatus === "pending"
        ? null
        : review?.reviewed_at || new Date().toISOString()
    const crossMktRequired = Boolean(review?.cross_mkt_required)

    return {
      post_id: postId,
      partner_id: partnerId,
      can_edit_draft: true,
      published_url: null,
      published_at: null,
      review_status: reviewStatus,
      review_note: review?.review_note.trim() || null,
      reviewed_at: reviewedAt,
      cross_mkt_required: crossMktRequired,
      cross_mkt_done_at: crossMktRequired
        ? review?.cross_mkt_done_at || null
        : null,
    }
  })
  const assetRows = form.assets
    .filter((asset) => asset.asset_url.trim())
    .map((asset, index) => ({
      post_id: postId,
      asset_url: asset.asset_url.trim(),
      asset_type:
        asset.asset_type === "video" || isVideoUrl(asset.asset_url) ? "video" : "image",
      description: asset.description || null,
      note: asset.note || null,
      sort_order: index,
    }))

  const [platformInsert, visibilityInsert, assetsInsert] = await Promise.all([
    platformRows.length
      ? db.from("post_platforms").insert(platformRows)
      : Promise.resolve({ error: null }),
    visibilityRows.length
      ? db.from("post_partner_visibility").insert(visibilityRows)
      : Promise.resolve({ error: null }),
    assetRows.length
      ? db.from("post_assets").insert(assetRows)
      : Promise.resolve({ error: null }),
  ])

  const insertError =
    platformInsert.error ?? visibilityInsert.error ?? assetsInsert.error
  if (insertError) throw insertError
}

async function updatePartnerEditableAssets(postId: string, assets: PostAsset[]) {
  const db = client()
  const updates = assets
    .filter((asset) => asset.id)
    .map((asset) =>
      db
        .from("post_assets")
        .update({
          description: asset.description || null,
          note: asset.note || null,
        })
        .eq("id", asset.id)
        .eq("post_id", postId)
    )

  const results = await Promise.all(updates)
  const error = results.find((result) => result.error)?.error
  if (error) throw error
}

export async function upsertPartner(input: Partial<Partner>) {
  const db = client()
  const payload = {
    name: input.name?.trim() ?? "",
    slug: input.slug?.trim().toLowerCase() ?? "",
    logo_url: input.logo_url || null,
    contact_email: mergeContactEmails(null, input.contact_email) || null,
    notes: input.notes || null,
  }

  if (!input.id) {
    const { data: existingPartner, error: existingError } = await db
      .from("partners")
      .select("id, contact_email, logo_url")
      .eq("slug", payload.slug)
      .maybeSingle()

    if (existingError) throw existingError

    if (existingPartner) {
      const { error } = await db
        .from("partners")
        .update({
          ...payload,
          logo_url: payload.logo_url || (existingPartner.logo_url as string | null),
          contact_email: mergeContactEmails(
            existingPartner.contact_email as string | null,
            payload.contact_email
          ) || null,
        })
        .eq("id", existingPartner.id as string)
      if (error) throw error
      return
    }
  }

  const { error } = input.id
    ? await db.from("partners").update(payload).eq("id", input.id)
    : await db.from("partners").upsert(payload, { onConflict: "slug" })
  if (error) throw error
}

export async function deletePartner(partnerId: string) {
  const db = client()
  const { error } = await db.from("partners").delete().eq("id", partnerId)
  if (error) throw error
}

export async function upsertRoleLabel(input: Partial<PartnerRoleLabel>) {
  const db = client()
  const payload = {
    name_vi: input.name_vi ?? "",
    name_en: input.name_en ?? "",
    color: input.color || "#171717",
  }

  const { error } = input.id
    ? await db.from("partner_role_labels").update(payload).eq("id", input.id)
    : await db.from("partner_role_labels").insert(payload)
  if (error) throw error
}

export async function upsertPlatform(input: Partial<Platform>) {
  const db = client()
  const payload = {
    platform_key: input.platform_key ?? "",
    name: input.name ?? "",
    is_active: input.is_active ?? true,
    is_preset: input.is_preset ?? false,
  }

  const { error } = input.id
    ? await db.from("platforms").update(payload).eq("id", input.id)
    : await db.from("platforms").insert(payload)
  if (error) throw error
}

export async function updateProfileRole(
  profileId: string,
  appRole: AppRole,
  primaryPartnerId: string | null
) {
  const db = client()
  const { error } = await db
    .from("profiles")
    .update({
      app_role: appRole,
      primary_partner_id: primaryPartnerId,
    })
    .eq("id", profileId)
  if (error) throw error
}

export async function upsertMembership(input: {
  user_id: string
  partner_id: string
  role_label_id: string | null
}) {
  const db = client()
  const { error } = await db.from("partner_memberships").upsert(
    {
      ...input,
      is_primary: true,
    },
    { onConflict: "user_id,partner_id" }
  )
  if (error) throw error
}

export async function createAdminUser(input: AdminCreateUserInput) {
  const db = client()
  const { data, error } = await db.functions.invoke("admin-create-user", {
    body: input,
  })

  if (error) {
    const context = (error as { context?: unknown }).context
    if (context instanceof Response) {
      const body = (await context
        .clone()
        .json()
        .catch(() => null)) as { error?: string } | null
      if (body?.error) throw new Error(body.error)
    }

    throw error
  }
  if (data?.error) throw new Error(data.error)

  return data as { id: string; email: string }
}
