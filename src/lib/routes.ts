export function isCalendarRoute(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/calendar" ||
    pathname === "/posts" ||
    /^\/partners\/[^/]+$/.test(pathname)
  )
}
