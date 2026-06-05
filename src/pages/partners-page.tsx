import { useState } from "react"
import type { FormEvent } from "react"
import { Copy, ImagePlus, Pencil, Trash2, X } from "lucide-react"
import { Link } from "react-router-dom"

import { useAppContext } from "@/app/app-context"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { t } from "@/lib/i18n"
import { deletePartner, uploadPartnerLogo, upsertPartner } from "@/lib/socials-api"
import type { Partner } from "@/lib/socials-types"

function normalizeContactEmails(value: string) {
  return value
    .split(/[\n,;]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join("\n")
}

function contactEmailList(value: string | null) {
  return normalizeContactEmails(value ?? "").split("\n").filter(Boolean)
}

export function PartnersPage() {
  const { data, language, reload } = useAppContext()
  const [partner, setPartner] = useState<Partial<Partner>>({})
  const [message, setMessage] = useState("")
  const [logoUploading, setLogoUploading] = useState(false)
  const isEditing = Boolean(partner.id)

  function resetForm() {
    setPartner({})
    setMessage("")
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setMessage("")
    try {
      await upsertPartner({
        ...partner,
        contact_email: normalizeContactEmails(partner.contact_email ?? ""),
      })
      resetForm()
      await reload()
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  async function uploadLogo(files: FileList | null) {
    const file = files?.[0]
    if (!file) return

    setMessage("")
    setLogoUploading(true)
    try {
      const logoUrl = await uploadPartnerLogo(file)
      setPartner((current) => ({ ...current, logo_url: logoUrl }))
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setLogoUploading(false)
    }
  }

  async function removePartner(item: Partner) {
    const confirmed = window.confirm(t(language, "deletePartnerConfirm"))
    if (!confirmed) return

    setMessage("")
    try {
      await deletePartner(item.id)
      if (partner.id === item.id) {
        resetForm()
      }
      await reload()
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  return (
    <div className="page-stack">
      <PageHeader title={t(language, "partners")} description={t(language, "addPartner")} />
      <Card>
        <CardContent className="pt-6">
          <form className="grid gap-4 lg:grid-cols-[150px_1fr_auto]" onSubmit={submit}>
            <div className="space-y-2">
              <label className="group grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed bg-muted/30 text-center text-sm text-muted-foreground hover:bg-muted">
                {partner.logo_url ? (
                  <img
                    alt={partner.name ?? "Partner logo"}
                    className="h-full w-full object-contain p-4"
                    src={partner.logo_url}
                  />
                ) : (
                  <span className="flex flex-col items-center gap-2 px-4">
                    <ImagePlus className="size-6" />
                    {logoUploading ? t(language, "uploadingLogo") : t(language, "uploadLogo")}
                  </span>
                )}
                <Input
                  accept="image/*"
                  className="hidden"
                  disabled={logoUploading}
                  type="file"
                  onChange={(event) => uploadLogo(event.target.files)}
                />
              </label>
              {partner.logo_url ? (
                <Button
                  className="w-full"
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => setPartner({ ...partner, logo_url: null })}
                >
                  <X />
                  {t(language, "deleteLogo")}
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                placeholder={t(language, "name")}
                value={partner.name ?? ""}
                onChange={(event) => setPartner({ ...partner, name: event.target.value })}
                required
              />
              <Input
                placeholder={t(language, "slug")}
                value={partner.slug ?? ""}
                onChange={(event) => setPartner({ ...partner, slug: event.target.value })}
                required
              />
              <Textarea
                className="min-h-20 md:col-span-2"
                placeholder={t(language, "contactEmailsPlaceholder")}
                value={partner.contact_email ?? ""}
                onChange={(event) =>
                  setPartner({ ...partner, contact_email: event.target.value })
                }
              />
            </div>
            <div className="flex gap-2 lg:flex-col">
              <Button className="flex-1 lg:w-32" disabled={logoUploading}>
                {isEditing ? t(language, "update") : t(language, "save")}
              </Button>
              {isEditing ? (
                <Button
                  type="button"
                  className="flex-1 lg:w-32"
                  variant="outline"
                  onClick={resetForm}
                >
                  <X />
                  {t(language, "cancel")}
                </Button>
              ) : null}
            </div>
          </form>
          {message ? <p className="mt-3 text-sm text-destructive">{message}</p> : null}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Logo</TableHead>
                <TableHead>{t(language, "name")}</TableHead>
                <TableHead>{t(language, "slug")}</TableHead>
                <TableHead>{t(language, "contactEmails")}</TableHead>
                <TableHead>Route</TableHead>
                <TableHead className="text-right">{t(language, "actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.partners.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    {item.logo_url ? (
                      <img
                        alt={item.name}
                        className="size-9 rounded-full object-contain ring-1 ring-border"
                        src={item.logo_url}
                      />
                    ) : (
                      <span className="grid size-9 place-items-center rounded-full bg-muted text-xs font-semibold">
                        {item.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.slug}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {contactEmailList(item.contact_email).map((email) => (
                        <span
                          key={email}
                          className="rounded-md border border-border bg-muted px-2 py-1 text-xs"
                        >
                          {email}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/partners/${item.slug}`}>/partners/{item.slug}</Link>
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        title={t(language, "copyRoute")}
                        aria-label={t(language, "copyRoute")}
                        onClick={() =>
                          navigator.clipboard.writeText(`${window.location.origin}/partners/${item.slug}`)
                        }
                      >
                        <Copy />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        title={t(language, "edit")}
                        aria-label={t(language, "edit")}
                        onClick={() => setPartner(item)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        title={t(language, "delete")}
                        aria-label={t(language, "delete")}
                        onClick={() => removePartner(item)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
