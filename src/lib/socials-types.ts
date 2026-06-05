export type Language = "vi" | "en"
export type AppRole = "admin" | "partner"
export type PostStatus = "draft" | "scheduled"
export type PostKind = "original" | "reshare"
export type ReviewStatus = "pending" | "approved" | "needs_changes"

export type PlatformContent = Record<string, { caption: string }>

export type Profile = {
  id: string
  email: string
  full_name: string | null
  app_role: AppRole
  primary_partner_id: string | null
}

export type Partner = {
  id: string
  name: string
  slug: string
  logo_url: string | null
  contact_email: string | null
  notes: string | null
}

export type PartnerRoleLabel = {
  id: string
  name_vi: string
  name_en: string
  color: string
}

export type PartnerMembership = {
  id: string
  user_id: string
  partner_id: string
  role_label_id: string | null
  is_primary: boolean
}

export type Platform = {
  id: string
  platform_key: string
  name: string
  is_preset: boolean
  is_active: boolean
}

export type AssetType = "image" | "video"

export type PostAsset = {
  id?: string
  post_id?: string
  asset_url: string
  asset_type?: AssetType
  description: string | null
  note: string | null
  sort_order: number
}

export type PostPartnerVisibility = {
  post_id?: string
  partner_id: string
  can_edit_draft: boolean
  published_url: string | null
  published_at: string | null
  review_status: ReviewStatus
  review_note: string | null
  reviewed_at: string | null
  cross_mkt_required: boolean
  cross_mkt_done_at: string | null
  partner?: Partner
}

export type SocialPost = {
  id: string
  title: string
  content_vi: string
  content_en: string
  internal_notes: string | null
  platform_content: PlatformContent
  post_kind: PostKind
  reshare_url: string | null
  status: PostStatus
  scheduled_at: string | null
  published_url: string | null
  published_at: string | null
  timezone: string
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  platforms: Platform[]
  visibility: PostPartnerVisibility[]
  assets: PostAsset[]
}

export type PostFormState = {
  id?: string
  title: string
  internal_notes: string
  platform_id: string
  platform_key: string
  platform_content: PlatformContent
  post_kind: PostKind
  reshare_url: string
  status: PostStatus
  scheduled_local: string
  published_url: string
  published_at: string
  partner_ids: string[]
  partner_review: Record<
    string,
    {
      review_status: ReviewStatus
      review_note: string
      reviewed_at: string
      cross_mkt_required: boolean
      cross_mkt_done_at: string
    }
  >
  assets: PostAsset[]
}

export type AppData = {
  profile: Profile | null
  profiles: Profile[]
  partners: Partner[]
  roleLabels: PartnerRoleLabel[]
  memberships: PartnerMembership[]
  platforms: Platform[]
  posts: SocialPost[]
}

export type AdminCreateUserInput = {
  email: string
  password: string
  full_name?: string
  app_role: AppRole
  primary_partner_id?: string | null
  role_label_id?: string | null
}
