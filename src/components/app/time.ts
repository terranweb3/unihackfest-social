export function formatSchedule(value: string | null) {
  if (!value) return "—"

  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value))
}

export function formatScheduleTime(value: string | null) {
  if (!value) return ""

  return new Intl.DateTimeFormat("vi-VN", {
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value))
}

export function canPartnerEditPost(post: { visibility: Array<{ can_edit_draft: boolean }> }) {
  return post.visibility.some((entry) => entry.can_edit_draft)
}
