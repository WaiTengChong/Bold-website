import { withBase } from "@/lib/utils";

export const ADMIN_NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "bookings", label: "Bookings" },
  { id: "slots", label: "Slots" },
  { id: "members", label: "Users" },
  { id: "content", label: "Content" },
  { id: "audit", label: "Audit" },
  { id: "settings", label: "Settings" },
] as const;

export type ViewId = (typeof ADMIN_NAV_ITEMS)[number]["id"];

export const ADMIN_TITLES: Record<ViewId, string> = {
  dashboard: "BOLD Console",
  bookings: "Bookings",
  slots: "Slots",
  members: "Users",
  content: "Content",
  audit: "Audit log",
  settings: "Settings",
};

export function adminHref(id: ViewId) {
  return withBase(id === "dashboard" ? "/console" : `/console/${id}`);
}

export function viewFromPath(pathname: string): ViewId {
  const path = pathname.replace(/\/+$/, "");
  for (const item of ADMIN_NAV_ITEMS) {
    if (item.id === "dashboard") continue;
    if (path.endsWith(`/console/${item.id}`)) return item.id;
  }
  return "dashboard";
}

export function samePath(a: string, b: string) {
  return a.replace(/\/+$/, "") === b.replace(/\/+$/, "");
}

export const SG_ADMIN_NAV = [
  { id: "dashboard", label: "Dashboard" },
  { id: "bookings", label: "Bookings" },
  { id: "slots", label: "Sessions" },
  { id: "members", label: "Guests" },
  { id: "content", label: "Content" },
  { id: "audit", label: "Audit" },
] as const;

export type SgViewId = (typeof SG_ADMIN_NAV)[number]["id"];

export function sgAdminHref(id: SgViewId) {
  return withBase(id === "dashboard" ? "/social-games-admin" : `/social-games-admin/${id}`);
}