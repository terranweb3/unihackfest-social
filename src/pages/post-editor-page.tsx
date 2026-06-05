import { useMemo, useState } from "react"
import type { FormEvent } from "react"
import { Check, Link2, Upload } from "lucide-react"

import { PlatformIcon } from "@/components/app/platform-icon"
import { useNavigate, useParams } from "react-router-dom"

import { useAppContext } from "@/app/app-context"
import { CheckListCard } from "@/components/app/check-list-card"
import { Field } from "@/components/app/form-field"
import { PageHeader } from "@/components/app/page-header"
import { ScheduleDateTimePicker } from "@/components/app/schedule-datetime-picker"
import {
  PlatformFeedPost,
  SocialFeedCanvas,
} from "@/components/app/social-feed-post"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { t } from "@/lib/i18n"
import { isVideoUrl, splitPostAssets } from "@/lib/post-media"
import {
  deletePost,
  emptyPostForm,
  platformCaption,
  postToForm,
  savePost,
  uploadPostImage,
} from "@/lib/socials-api"
import type {
  Partner,
  Platform,
  PostAsset,
  PostFormState,
  SocialPost,
} from "@/lib/socials-types"

type WizardStep = "platform" | "images" | "content"
type PreviewPlatform = "facebook" | "linkedin" | "x"

const previewPlatformKeys: PreviewPlatform[] = ["facebook", "linkedin", "x"]
const stepOrder: WizardStep[] = ["platform", "images", "content"]

function defaultScheduleLocal() {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60 * 1000)
  return local.toISOString().slice(0, 16)
}

export function PostEditorPage() {
  const { postId } = useParams()
  const context = useAppContext()
  const existing = context.data.posts.find((post) => post.id === postId)

  return (
    <PostEditorForm
      key={existing?.id ?? "new"}
      context={context}
      existing={existing}
    />
  )
}

function PostEditorForm({
  context,
  existing,
}: {
  context: ReturnType<typeof useAppContext>
  existing?: SocialPost
}) {
  const navigate = useNavigate()
  const { data, isAdmin, language, reload } = context
  const [step, setStep] = useState<WizardStep>(
    existing ? "content" : "platform"
  )
  const [form, setForm] = useState<PostFormState>(
    existing ? postToForm(existing) : emptyPostForm()
  )
  const [message, setMessage] = useState("")
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const busy = saving || deleting || uploading

  const previewPlatforms = useMemo(
    () =>
      data.platforms.filter((platform) =>
        previewPlatformKeys.includes(platform.platform_key as PreviewPlatform)
      ),
    [data.platforms]
  )
  const selectedPlatform = previewPlatforms.find(
    (platform) => platform.id === form.platform_id
  )
  const caption = platformCaption(form.platform_content, form.platform_key)
  const mediaAssets = form.assets.filter((asset) => asset.asset_url.trim())
  const { images, videos } = splitPostAssets(form.assets)
  const currentStepIndex = stepOrder.indexOf(step)
  const canContinueFromPlatform = Boolean(form.platform_id && form.platform_key)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canContinueFromPlatform) {
      setMessage(t(language, "choosePlatformFirst"))
      setStep("platform")
      return
    }
    if (form.partner_ids.length === 0) {
      setMessage(t(language, "chooseMentionedPartner"))
      return
    }

    setMessage("")
    setSaving(true)
    try {
      await savePost(form, true, language)
      await reload()
      navigate("/")
    } catch (nextError) {
      setMessage((nextError as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!form.id || !isAdmin) return
    if (!window.confirm(t(language, "deletePostConfirm"))) return

    setMessage("")
    setDeleting(true)
    try {
      await deletePost(form.id)
      await reload()
      navigate("/")
    } catch (nextError) {
      setMessage((nextError as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  function choosePlatform(platform: Platform) {
    setForm((current) => ({
      ...current,
      platform_id: platform.id,
      platform_key: platform.platform_key,
      platform_content: {
        ...current.platform_content,
        [platform.platform_key]: current.platform_content[platform.platform_key] ?? {
          caption: "",
        },
      },
    }))
  }

  function setCaption(nextCaption: string) {
    if (!form.platform_key) return

    setForm((current) => ({
      ...current,
      platform_content: {
        ...current.platform_content,
        [current.platform_key]: { caption: nextCaption },
      },
    }))
  }

  function removeAsset(asset: PostAsset) {
    setForm((current) => ({
      ...current,
      assets: current.assets.filter(
        (item) =>
          item !== asset &&
          (item.id ? item.id !== asset.id : item.asset_url !== asset.asset_url)
      ),
    }))
  }

  function addVideoLink(url: string) {
    const trimmed = url.trim()
    if (!trimmed) return

    if (!isVideoUrl(trimmed)) {
      setMessage(t(language, "invalidVideoUrl"))
      return
    }

    setMessage("")
    setForm((current) => ({
      ...current,
      assets: [
        ...current.assets.filter((asset) => asset.asset_url.trim()),
        {
          asset_url: trimmed,
          asset_type: "video",
          description: "",
          note: "",
          sort_order: current.assets.length,
        },
      ],
    }))
  }

  async function uploadImages(files: FileList | null) {
    if (!files?.length) return

    setMessage("")
    setUploading(true)
    try {
      const urls = await Promise.all(Array.from(files).map(uploadPostImage))
      setForm((current) => ({
        ...current,
        assets: [
          ...current.assets.filter((asset) => asset.asset_url.trim()),
          ...urls.map((assetUrl, index) => ({
            asset_url: assetUrl,
            asset_type: "image" as const,
            description: "",
            note: "",
            sort_order: current.assets.length + index,
          })),
        ],
      }))
    } catch (nextError) {
      setMessage((nextError as Error).message)
    } finally {
      setUploading(false)
    }
  }

  function nextStep() {
    if (step === "platform" && !canContinueFromPlatform) {
      setMessage(t(language, "choosePlatformFirst"))
      return
    }

    setMessage("")
    setStep(stepOrder[Math.min(currentStepIndex + 1, stepOrder.length - 1)])
  }

  function previousStep() {
    setStep(stepOrder[Math.max(currentStepIndex - 1, 0)])
  }

  return (
    <form className="page-stack" onSubmit={handleSubmit}>
      <PageHeader
        title={form.id ? t(language, "updateSamplePost") : t(language, "createSamplePost")}
        description={t(language, "wizardEditorHint")}
        action={
          step === "content" ? (
            <div className="flex flex-wrap gap-2">
              {form.id && isAdmin ? (
                <Button
                  disabled={busy}
                  type="button"
                  variant="destructive"
                  onClick={handleDelete}
                >
                  {deleting ? t(language, "deleting") : t(language, "delete")}
                </Button>
              ) : null}
              <Button disabled={busy || !canContinueFromPlatform} type="submit">
                {saving ? t(language, "saving") : t(language, "save")}
              </Button>
            </div>
          ) : null
        }
      />

      <StepIndicator language={language} step={step} />

      {message ? (
        <div className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
          {message}
        </div>
      ) : null}

      {step === "platform" ? (
        <PlatformStep
          language={language}
          platforms={previewPlatforms}
          selectedPlatformId={form.platform_id}
          onChoose={choosePlatform}
        />
      ) : null}

      {step === "images" ? (
        <MediaStep
          language={language}
          mediaAssets={mediaAssets}
          uploading={uploading}
          onAddVideo={addVideoLink}
          onRemove={removeAsset}
          onSkip={nextStep}
          onUpload={uploadImages}
        />
      ) : null}

      {step === "content" ? (
        <ContentStep
          caption={caption}
          form={form}
          images={images}
          videos={videos}
          language={language}
          partners={data.partners}
          platform={selectedPlatform}
          onCaptionChange={setCaption}
          onFormChange={setForm}
        />
      ) : null}

      <div className="flex justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={currentStepIndex === 0}
          onClick={previousStep}
        >
          {t(language, "previous")}
        </Button>
        {step !== "content" ? (
          <Button type="button" disabled={busy} onClick={nextStep}>
            {t(language, "next")}
          </Button>
        ) : null}
      </div>
    </form>
  )
}

function StepIndicator({
  language,
  step,
}: {
  language: ReturnType<typeof useAppContext>["language"]
  step: WizardStep
}) {
  return (
    <div className="grid gap-2 md:grid-cols-3">
      {stepOrder.map((item, index) => {
        const active = item === step
        const completed = stepOrder.indexOf(step) > index

        return (
          <div
            key={item}
            className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm ${
              active ? "border-primary bg-primary/5" : "border-border bg-background"
            }`}
          >
            <span
              className={`grid size-6 place-items-center rounded-full text-xs ${
                completed || active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {completed ? <Check className="size-3.5" /> : index + 1}
            </span>
            {t(language, `wizard_${item}`)}
          </div>
        )
      })}
    </div>
  )
}

function PlatformStep({
  language,
  platforms,
  selectedPlatformId,
  onChoose,
}: {
  language: ReturnType<typeof useAppContext>["language"]
  platforms: Platform[]
  selectedPlatformId: string
  onChoose: (platform: Platform) => void
}) {
  return (
    <Card size="sm">
      <CardHeader className="pb-0">
        <CardTitle>{t(language, "choosePlatform")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 pt-3 md:grid-cols-3">
        {platforms.map((platform) => (
          <button
            key={platform.id}
            className={`rounded-lg border p-3 text-left transition-colors hover:bg-muted ${
              selectedPlatformId === platform.id
                ? "border-primary bg-primary/5"
                : "border-border bg-background"
            }`}
            type="button"
            onClick={() => onChoose(platform)}
          >
            <div className="mb-3 flex size-9 items-center justify-center rounded-md bg-muted">
              <PlatformIcon platformKey={platform.platform_key} />
            </div>
            <p className="font-medium">{platform.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(language, `${platform.platform_key}PreviewHint`)}
            </p>
          </button>
        ))}
      </CardContent>
    </Card>
  )
}

function MediaStep({
  language,
  mediaAssets,
  uploading,
  onAddVideo,
  onRemove,
  onSkip,
  onUpload,
}: {
  language: ReturnType<typeof useAppContext>["language"]
  mediaAssets: PostAsset[]
  uploading: boolean
  onAddVideo: (url: string) => void
  onRemove: (asset: PostAsset) => void
  onSkip: () => void
  onUpload: (files: FileList | null) => void
}) {
  const [videoUrl, setVideoUrl] = useState("")
  const { images, videos } = splitPostAssets(mediaAssets)

  return (
    <Card size="sm">
      <CardHeader className="pb-0">
        <CardTitle>{t(language, "media")}</CardTitle>
        <p className="text-xs text-muted-foreground">{t(language, "mediaOptionalHint")}</p>
      </CardHeader>
      <CardContent className="space-y-4 pt-3">
        <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-center">
          <Upload className="size-6 text-muted-foreground" />
          <span className="font-medium">
            {uploading ? t(language, "uploading") : t(language, "uploadImages")}
          </span>
          <span className="text-sm text-muted-foreground">
            {t(language, "uploadImagesHint")}
          </span>
          <Input
            accept="image/*"
            className="hidden"
            disabled={uploading}
            multiple
            type="file"
            onChange={(event) => onUpload(event.target.files)}
          />
        </label>

        <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/20 p-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Link2 className="size-4 text-muted-foreground" />
            {t(language, "videoLink")}
          </div>
          <p className="text-xs text-muted-foreground">{t(language, "videoLinkHint")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder={t(language, "videoLinkPlaceholder")}
              type="url"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
            />
            <Button
              className="shrink-0 sm:w-auto"
              type="button"
              variant="secondary"
              onClick={() => {
                onAddVideo(videoUrl)
                setVideoUrl("")
              }}
            >
              {t(language, "addVideo")}
            </Button>
          </div>
        </div>

        {mediaAssets.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((asset) => (
              <div
                key={asset.id ?? asset.asset_url}
                className="overflow-hidden rounded-lg border border-border"
              >
                <img
                  alt={t(language, "postImage")}
                  className="aspect-video w-full object-cover"
                  src={asset.asset_url}
                />
                <div className="p-2">
                  <Button
                    className="w-full"
                    type="button"
                    variant="outline"
                    onClick={() => onRemove(asset)}
                  >
                    {t(language, "delete")}
                  </Button>
                </div>
              </div>
            ))}
            {videos.map((asset) => (
              <div
                key={asset.id ?? asset.asset_url}
                className="overflow-hidden rounded-lg border border-border"
              >
                <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-muted/50 p-4 text-center">
                  <Link2 className="size-8 text-muted-foreground" />
                  <p className="line-clamp-3 text-xs text-muted-foreground">
                    {asset.asset_url}
                  </p>
                </div>
                <div className="p-2">
                  <Button
                    className="w-full"
                    type="button"
                    variant="outline"
                    onClick={() => onRemove(asset)}
                  >
                    {t(language, "delete")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t(language, "noMediaYet")}</p>
        )}
        <Button className="w-full sm:w-auto" type="button" variant="outline" onClick={onSkip}>
          {t(language, "skipMedia")}
        </Button>
      </CardContent>
    </Card>
  )
}

function ContentStep({
  caption,
  form,
  images,
  videos,
  language,
  partners,
  platform,
  onCaptionChange,
  onFormChange,
}: {
  caption: string
  form: PostFormState
  images: PostAsset[]
  videos: PostAsset[]
  language: ReturnType<typeof useAppContext>["language"]
  partners: ReturnType<typeof useAppContext>["data"]["partners"]
  platform?: Platform
  onCaptionChange: (caption: string) => void
  onFormChange: (form: PostFormState) => void
}) {
  const selectedPartners = partners.filter((partner) =>
    form.partner_ids.includes(partner.id)
  )

  function updatePartnerReview(
    partnerId: string,
    patch: Partial<PostFormState["partner_review"][string]>
  ) {
    const current = form.partner_review[partnerId] ?? {
      review_status: "pending" as const,
      review_note: "",
      reviewed_at: "",
      cross_mkt_required: false,
      cross_mkt_done_at: "",
    }
    const next = { ...current, ...patch }

    onFormChange({
      ...form,
      partner_review: {
        ...form.partner_review,
        [partnerId]: next,
      },
    })
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_min(100%,400px)]">
      <div className="space-y-3">
        <Card size="sm">
          <CardHeader className="pb-0">
            <CardTitle>{t(language, "caption")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            <Field label={t(language, "title")}>
              <Input
                value={form.title}
                onChange={(event) =>
                  onFormChange({ ...form, title: event.target.value })
                }
              />
            </Field>
            <Field label={t(language, "caption")}>
              <Textarea
                value={caption}
                rows={8}
                onChange={(event) => onCaptionChange(event.target.value)}
              />
            </Field>
            {form.platform_key === "x" ? (
              <p className="text-sm text-muted-foreground">
                {caption.length}/280
              </p>
            ) : null}
            <Field label={t(language, "internalNotes")}>
              <Textarea
                placeholder={t(language, "internalNotes")}
                rows={4}
                value={form.internal_notes}
                onChange={(event) =>
                  onFormChange({ ...form, internal_notes: event.target.value })
                }
              />
            </Field>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="pb-0">
            <CardTitle>{t(language, "schedule")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 pt-3 md:grid-cols-2">
            <Field label={t(language, "status")}>
              <Select
                value={form.status}
                onValueChange={(value) =>
                  onFormChange({
                    ...form,
                    status: value as PostFormState["status"],
                    scheduled_local:
                      value === "scheduled" && !form.scheduled_local
                        ? defaultScheduleLocal()
                        : form.scheduled_local,
                  })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">{t(language, "draft")}</SelectItem>
                  <SelectItem value="scheduled">{t(language, "scheduled")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="md:col-span-2">
              <ScheduleDateTimePicker
                language={language}
                value={form.scheduled_local}
                onChange={(scheduled_local) =>
                  onFormChange({
                    ...form,
                    scheduled_local,
                    status: scheduled_local ? "scheduled" : "draft",
                  })
                }
              />
            </div>
            <Field label={t(language, "publishedUrl")}>
              <Input
                type="url"
                placeholder="https://..."
                value={form.published_url}
                onChange={(event) => {
                  const value = event.target.value
                  onFormChange({
                    ...form,
                    published_url: value,
                    published_at:
                      value && !form.published_at
                        ? new Date().toISOString()
                        : value
                          ? form.published_at
                          : "",
                  })
                }}
              />
            </Field>
            <div className="self-end rounded-md border bg-muted/30 px-2.5 py-2 text-xs text-muted-foreground md:col-span-2">
              {form.published_url
                ? t(language, "coreliaPublishedUrlDoneHint")
                : t(language, "coreliaPublishedUrlEmptyHint")}
            </div>
          </CardContent>
        </Card>

        <CheckListCard
          title={t(language, "mentionedPartners")}
          items={partners}
          selected={form.partner_ids}
          disabled={false}
          getLabel={(partner) => partner.name}
          onChange={(partnerIds) =>
            onFormChange({ ...form, partner_ids: partnerIds })
          }
        />
        {selectedPartners.length > 0 ? (
          <PartnerReviewCard
            form={form}
            language={language}
            partners={selectedPartners}
            onUpdate={updatePartnerReview}
          />
        ) : null}
      </div>

      <div className="xl:sticky xl:top-4 xl:self-start">
        <PlatformPreview
          platformKey={platform?.platform_key}
          caption={caption}
          images={images}
          videos={videos}
          language={language}
          partner={null}
        />
      </div>
    </div>
  )
}

function PartnerReviewCard({
  form,
  language,
  partners,
  onUpdate,
}: {
  form: PostFormState
  language: ReturnType<typeof useAppContext>["language"]
  partners: Partner[]
  onUpdate: (
    partnerId: string,
    patch: Partial<PostFormState["partner_review"][string]>
  ) => void
}) {
  return (
    <Card size="sm">
      <CardHeader className="pb-0">
        <CardTitle>{t(language, "brandingReviewAndCrossMkt")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-3">
        {partners.map((partner) => (
          <div
            key={partner.id}
            className="grid gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,180px)_1fr]"
          >
            <div className="flex min-w-0 items-center gap-2">
              {partner.logo_url ? (
                <img
                  alt={partner.name}
                  className="size-9 shrink-0 rounded-full object-contain ring-1 ring-border"
                  src={partner.logo_url}
                />
              ) : (
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">
                  {partner.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-medium">{partner.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t(language, "needsBrandingReview")}
                </p>
              </div>
            </div>
            <div className="grid gap-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label={t(language, "reviewStatus")}>
                  <Select
                    value={form.partner_review[partner.id]?.review_status ?? "pending"}
                    onValueChange={(value) =>
                      onUpdate(partner.id, {
                        review_status: value as PostFormState["partner_review"][string]["review_status"],
                        reviewed_at:
                          value === "pending"
                            ? ""
                            : form.partner_review[partner.id]?.reviewed_at ||
                              new Date().toISOString(),
                      })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">{t(language, "reviewPending")}</SelectItem>
                      <SelectItem value="approved">{t(language, "reviewApproved")}</SelectItem>
                      <SelectItem value="needs_changes">{t(language, "reviewNeedsChanges")}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid gap-2 rounded-md border bg-muted/20 p-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      checked={Boolean(form.partner_review[partner.id]?.cross_mkt_required)}
                      type="checkbox"
                      onChange={(event) =>
                        onUpdate(partner.id, {
                          cross_mkt_required: event.target.checked,
                          cross_mkt_done_at: event.target.checked
                            ? form.partner_review[partner.id]?.cross_mkt_done_at ?? ""
                            : "",
                        })
                      }
                    />
                    {t(language, "crossMktRequired")}
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      checked={Boolean(form.partner_review[partner.id]?.cross_mkt_done_at)}
                      disabled={!form.partner_review[partner.id]?.cross_mkt_required}
                      type="checkbox"
                      onChange={(event) =>
                        onUpdate(partner.id, {
                          cross_mkt_done_at: event.target.checked
                            ? new Date().toISOString()
                            : "",
                        })
                      }
                    />
                    {t(language, "crossMktPinged")}
                  </label>
                </div>
              </div>
              <Field label={t(language, "reviewNote")}>
                <Textarea
                  rows={2}
                  value={form.partner_review[partner.id]?.review_note ?? ""}
                  onChange={(event) =>
                    onUpdate(partner.id, { review_note: event.target.value })
                  }
                />
              </Field>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function PlatformPreview({
  platformKey,
  caption,
  images,
  videos,
  language,
  partner,
}: {
  platformKey?: string
  caption: string
  images: PostAsset[]
  videos: PostAsset[]
  language: ReturnType<typeof useAppContext>["language"]
  partner: Partner | null
}) {
  const previewCaption = caption.trim() || t(language, "emptyContent")

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{t(language, "preview")}</p>
      <SocialFeedCanvas>
        <PlatformFeedPost
          caption={previewCaption}
          images={images}
          language={language}
          videos={videos}
          partner={partner}
          platformKey={platformKey}
          showChrome={false}
        />
      </SocialFeedCanvas>
    </div>
  )
}
