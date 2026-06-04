import { Link } from "react-router-dom"

import { PageHeader } from "@/components/app/page-header"
import { PostTable } from "@/components/app/post-table"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAppContext } from "@/app/app-context"
import { t } from "@/lib/i18n"

export function PostsPage() {
  const { data, language, isAdmin } = useAppContext()

  return (
    <div className="page-stack">
      <PageHeader
        title={t(language, "posts")}
        description={t(language, "partnerHint")}
        action={
          isAdmin ? (
            <Button asChild>
              <Link to="/posts/new">{t(language, "createPost")}</Link>
            </Button>
          ) : null
        }
      />
      <Card>
        <CardContent className="pt-6">
          <PostTable posts={data.posts} language={language} />
        </CardContent>
      </Card>
    </div>
  )
}
