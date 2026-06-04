import { useState } from "react"
import type { FormEvent } from "react"

import { useAppContext } from "@/app/app-context"
import { PageHeader } from "@/components/app/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { t } from "@/lib/i18n"
import {
  createAdminUser,
  updateProfileRole,
  upsertMembership,
  upsertPlatform,
  upsertRoleLabel,
} from "@/lib/socials-api"
import type {
  AdminCreateUserInput,
  AppData,
  AppRole,
  Language,
  PartnerRoleLabel,
  Platform,
  Profile,
} from "@/lib/socials-types"

export function SettingsPage() {
  const { data, language, reload } = useAppContext()

  return (
    <div className="page-stack">
      <PageHeader title={t(language, "settings")} description={t(language, "adminHint")} />
      <UsersAdmin data={data} language={language} reload={reload} />
      <RoleLabelsAdmin data={data} language={language} reload={reload} />
      <PlatformsAdmin data={data} language={language} reload={reload} />
    </div>
  )
}

function UsersAdmin({
  data,
  language,
  reload,
}: {
  data: AppData
  language: Language
  reload: () => Promise<void>
}) {
  const [newUser, setNewUser] = useState<AdminCreateUserInput>({
    email: "",
    password: "",
    full_name: "",
    app_role: "partner",
    primary_partner_id: null,
    role_label_id: null,
  })
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [isCreating, setIsCreating] = useState(false)

  async function createUser(event: FormEvent) {
    event.preventDefault()
    setMessage("")
    setError("")
    setIsCreating(true)

    try {
      const created = await createAdminUser({
        ...newUser,
        email: newUser.email.trim(),
        full_name: newUser.full_name?.trim(),
        primary_partner_id: newUser.primary_partner_id || null,
        role_label_id: newUser.role_label_id || null,
      })

      setMessage(`${t(language, "createdUser")}: ${created.email}`)
      setNewUser({
        email: "",
        password: "",
        full_name: "",
        app_role: "partner",
        primary_partner_id: null,
        role_label_id: null,
      })
      await reload()
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : String(createError))
    } finally {
      setIsCreating(false)
    }
  }

  async function updateUser(profile: Profile, appRole: AppRole, partnerId: string) {
    await updateProfileRole(profile.id, appRole, partnerId || null)
    if (partnerId) {
      await upsertMembership({
        user_id: profile.id,
        partner_id: partnerId,
        role_label_id: null,
      })
    }
    await reload()
  }

  async function updateUserLabel(profile: Profile, roleLabelId: string) {
    const partnerId = profile.primary_partner_id
    if (!partnerId) return

    await upsertMembership({
      user_id: profile.id,
      partner_id: partnerId,
      role_label_id: roleLabelId === "none" ? null : roleLabelId,
    })
    await reload()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(language, "users")}</CardTitle>
        <CardDescription>{t(language, "createUserHint")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form className="grid gap-3 lg:grid-cols-6" onSubmit={createUser}>
          <Input
            className="lg:col-span-2"
            type="email"
            placeholder={t(language, "email")}
            value={newUser.email}
            onChange={(event) => setNewUser({ ...newUser, email: event.target.value })}
            required
          />
          <Input
            placeholder={t(language, "fullName")}
            value={newUser.full_name ?? ""}
            onChange={(event) =>
              setNewUser({ ...newUser, full_name: event.target.value })
            }
          />
          <Input
            type="password"
            placeholder={t(language, "temporaryPassword")}
            value={newUser.password}
            onChange={(event) =>
              setNewUser({ ...newUser, password: event.target.value })
            }
            minLength={6}
            required
          />
          <Select
            value={newUser.app_role}
            onValueChange={(value) =>
              setNewUser({ ...newUser, app_role: value as AppRole })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="partner">partner</SelectItem>
              <SelectItem value="admin">admin</SelectItem>
            </SelectContent>
          </Select>
          <Button disabled={isCreating}>
            {isCreating ? t(language, "creating") : t(language, "createUser")}
          </Button>
          <Select
            value={newUser.primary_partner_id ?? "none"}
            onValueChange={(value) =>
              setNewUser({
                ...newUser,
                primary_partner_id: value === "none" ? null : value,
                role_label_id: value === "none" ? null : newUser.role_label_id,
              })
            }
          >
            <SelectTrigger className="w-full lg:col-span-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t(language, "noPartner")}</SelectItem>
              {data.partners.map((partner) => (
                <SelectItem key={partner.id} value={partner.id}>
                  {partner.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            disabled={!newUser.primary_partner_id}
            value={newUser.role_label_id ?? "none"}
            onValueChange={(value) =>
              setNewUser({
                ...newUser,
                role_label_id: value === "none" ? null : value,
              })
            }
          >
            <SelectTrigger className="w-full lg:col-span-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t(language, "noRole")}</SelectItem>
              {data.roleLabels.map((label) => (
                <SelectItem key={label.id} value={label.id}>
                  {language === "vi" ? label.name_vi : label.name_en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </form>
        {message ? (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t(language, "email")}</TableHead>
              <TableHead>{t(language, "appRole")}</TableHead>
              <TableHead>{t(language, "primaryPartner")}</TableHead>
              <TableHead>{t(language, "roleLabel")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.profiles.map((profile) => {
              const membership = data.memberships.find(
                (item) =>
                  item.user_id === profile.id &&
                  item.partner_id === profile.primary_partner_id
              )

              return (
                <TableRow key={profile.id}>
                  <TableCell>{profile.email}</TableCell>
                  <TableCell>
                    <Select
                      value={profile.app_role}
                      onValueChange={(value) =>
                        updateUser(
                          profile,
                          value as AppRole,
                          profile.primary_partner_id ?? ""
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">admin</SelectItem>
                        <SelectItem value="partner">partner</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={profile.primary_partner_id ?? "none"}
                      onValueChange={(value) =>
                        updateUser(
                          profile,
                          profile.app_role,
                          value === "none" ? "" : value
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t(language, "noPartner")}</SelectItem>
                        {data.partners.map((partner) => (
                          <SelectItem key={partner.id} value={partner.id}>
                            {partner.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      disabled={!profile.primary_partner_id}
                      value={membership?.role_label_id ?? "none"}
                      onValueChange={(value) => updateUserLabel(profile, value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t(language, "noRole")}</SelectItem>
                        {data.roleLabels.map((label) => (
                          <SelectItem key={label.id} value={label.id}>
                            {language === "vi" ? label.name_vi : label.name_en}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function RoleLabelsAdmin({
  data,
  language,
  reload,
}: {
  data: AppData
  language: Language
  reload: () => Promise<void>
}) {
  const [label, setLabel] = useState<Partial<PartnerRoleLabel>>({
    color: "#171717",
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    await upsertRoleLabel(label)
    setLabel({ color: "#171717" })
    await reload()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(language, "roles")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form className="grid gap-3 md:grid-cols-4" onSubmit={submit}>
          <Input
            placeholder={t(language, "roleVi")}
            value={label.name_vi ?? ""}
            onChange={(event) => setLabel({ ...label, name_vi: event.target.value })}
            required
          />
          <Input
            placeholder={t(language, "roleEn")}
            value={label.name_en ?? ""}
            onChange={(event) => setLabel({ ...label, name_en: event.target.value })}
            required
          />
          <Input
            type="color"
            value={label.color ?? "#171717"}
            onChange={(event) => setLabel({ ...label, color: event.target.value })}
          />
          <Button>{t(language, "addRole")}</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {data.roleLabels.map((item) => (
            <Badge key={item.id} style={{ backgroundColor: item.color }}>
              {language === "vi" ? item.name_vi : item.name_en}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function PlatformsAdmin({
  data,
  language,
  reload,
}: {
  data: AppData
  language: Language
  reload: () => Promise<void>
}) {
  const [platform, setPlatform] = useState<Partial<Platform>>({ is_active: true })

  async function submit(event: FormEvent) {
    event.preventDefault()
    await upsertPlatform(platform)
    setPlatform({ is_active: true })
    await reload()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t(language, "platforms")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form className="grid gap-3 md:grid-cols-4" onSubmit={submit}>
          <Input
            placeholder={t(language, "platformKey")}
            value={platform.platform_key ?? ""}
            onChange={(event) =>
              setPlatform({ ...platform, platform_key: event.target.value })
            }
            required
          />
          <Input
            placeholder={t(language, "name")}
            value={platform.name ?? ""}
            onChange={(event) => setPlatform({ ...platform, name: event.target.value })}
            required
          />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={platform.is_active ?? true}
              onCheckedChange={(checked) =>
                setPlatform({ ...platform, is_active: checked === true })
              }
            />
            {t(language, "active")}
          </label>
          <Button>{t(language, "addPlatform")}</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {data.platforms.map((item) => (
            <Badge key={item.id} variant={item.is_active ? "secondary" : "outline"}>
              {item.name}
              {item.is_preset ? ` · ${t(language, "preset")}` : ""}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
