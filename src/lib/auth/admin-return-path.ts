export function adminReturnPath(value: unknown) {
  if (value === "/changelog/" || value === "/changelog/?lang=en") return value;
  if (typeof value !== "string" || !value.startsWith("/admin/"))
    return "/admin/";
  if (/[\p{Cc}\\]/u.test(value)) return "/admin/";

  const url = new URL(value, "https://admin.invalid");
  if (!url.pathname.startsWith("/admin/")) return "/admin/";
  if (
    url.pathname === "/admin/login" ||
    url.pathname.startsWith("/admin/login/")
  ) {
    return "/admin/";
  }

  return url.pathname + url.search + url.hash;
}
