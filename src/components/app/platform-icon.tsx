import { cn } from "@/lib/utils"

export function PlatformIcon({
  className,
  platformKey,
  size = "md",
}: {
  className?: string
  platformKey: string
  size?: "sm" | "md"
}) {
  const sizeClass = size === "sm" ? "size-7 text-xs" : "size-9 text-sm"

  if (platformKey === "linkedin") {
    return (
      <span
        className={cn(
          sizeClass,
          "grid shrink-0 place-items-center rounded-md bg-[#0a66c2] font-bold text-white",
          className
        )}
      >
        in
      </span>
    )
  }

  if (platformKey === "x") {
    return (
      <span
        className={cn(
          sizeClass,
          "grid shrink-0 place-items-center rounded-md bg-black font-bold text-white",
          className
        )}
      >
        X
      </span>
    )
  }

  return (
    <span
      className={cn(
        sizeClass,
        "grid shrink-0 place-items-center rounded-md bg-[#1877f2] font-bold text-white",
        className
      )}
    >
      f
    </span>
  )
}
