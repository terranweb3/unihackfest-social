import { Link } from "react-router-dom"

import { cn } from "@/lib/utils"

const LOGO_SRC = "/favicon.png"

export function AppLogo({
  className,
  imageClassName,
  name,
  showName = true,
  to = "/",
}: {
  className?: string
  imageClassName?: string
  name?: string
  showName?: boolean
  to?: string | null
}) {
  const content = (
    <>
      <img
        alt="UniHackfest"
        className={cn("size-8 shrink-0 rounded-full object-cover", imageClassName)}
        src={LOGO_SRC}
      />
      {showName && name ? (
        <span className="truncate text-base font-semibold leading-snug">{name}</span>
      ) : null}
    </>
  )

  const classes = cn("inline-flex min-w-0 items-center gap-2", className)

  if (to) {
    return (
      <Link className={cn(classes, "transition-opacity hover:opacity-90")} to={to}>
        {content}
      </Link>
    )
  }

  return <div className={classes}>{content}</div>
}
