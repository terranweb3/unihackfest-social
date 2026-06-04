import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/app/page-header"
import { PostTable } from "@/components/app/post-table"
import { StatCard } from "@/components/app/stat-card"
import { useAppContext } from "@/app/app-context"
import { t } from "@/lib/i18n"

export function OverviewPage() {
  const { data, language, isAdmin } = useAppContext()
  const draftCount = data.posts.filter((post) => post.status === "draft").length
  const scheduledCount = data.posts.filter(
    (post) => post.status === "scheduled"
  ).length

  return (
    <div className="page-stack">
      <PageHeader
        title={t(language, "dashboard")}
        description={t(language, "overviewCopy")}
      />
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label={t(language, "draft")} value={draftCount} />
        <StatCard label={t(language, "scheduled")} value={scheduledCount} />
        <StatCard label={t(language, "partners")} value={data.partners.length} />
        <StatCard label={t(language, "platforms")} value={data.platforms.length} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t(language, "posts")}</CardTitle>
          <CardDescription>
            {isAdmin ? t(language, "adminHint") : t(language, "partnerHint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PostTable posts={data.posts.slice(0, 6)} language={language} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t(language, "partnerRoles")}</CardTitle>
          <CardDescription>{t(language, "partnerRolesHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3">
            {data.profiles
              .filter((profile) => isAdmin || profile.id === data.profile?.id)
              .map((profile) => {
                const membership = data.memberships.find(
                  (item) =>
                    item.user_id === profile.id &&
                    item.partner_id === profile.primary_partner_id
                )
                const partner = data.partners.find(
                  (item) => item.id === profile.primary_partner_id
                )
                const roleLabel = data.roleLabels.find(
                  (item) => item.id === membership?.role_label_id
                )

                return (
                  <div
                    key={profile.id}
                    className="flex flex-col gap-2 rounded-lg border border-border p-3 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="font-medium">{profile.email}</p>
                      <p className="text-sm text-muted-foreground">
                        {partner?.name ?? t(language, "noPartner")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={profile.app_role === "admin" ? "default" : "secondary"}>
                        {profile.app_role}
                      </Badge>
                      <Badge variant="outline">
                        {roleLabel
                          ? language === "vi"
                            ? roleLabel.name_vi
                            : roleLabel.name_en
                          : t(language, "noRole")}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            {data.profiles.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t(language, "noPartnerRoles")}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
