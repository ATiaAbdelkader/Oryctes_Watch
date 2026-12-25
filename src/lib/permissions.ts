import type { Role } from "./types";

/**
 * Role permission logic (pure functions, unit-tested). This mirrors the
 * Row Level Security policies in supabase/migrations/ — the database is the
 * enforcement; these helpers only shape the UI so users are not offered
 * actions the server would reject.
 *
 * Roles: admin, researcher, field_technician, reviewer are authenticated
 * accounts (profiles.role). "public" is an unauthenticated visitor (or an
 * account with no role assigned yet): aggregates and literature only.
 * There is no anonymous guest sign-in and no self-claimed admin.
 */

/** Farm-level modules require a real, role-assigned account. */
export const canViewFarmData = (role: Role): boolean => role !== "public";

/** Register farms, submit visits, upload photos. Reviewer never submits. */
export const canCreateFieldData = (role: Role): boolean =>
  role === "admin" || role === "researcher" || role === "field_technician";

/**
 * Verify observations: admin/reviewer only, and nobody verifies their own
 * submission. In demo mode there are no user ids, so ownership is unknown
 * and only the role check applies (the database enforces the rest).
 */
export const canVerify = (
  role: Role,
  opts: { userId?: string | null; submittedBy?: string | null } = {},
): boolean => {
  if (role !== "admin" && role !== "reviewer") return false;
  if (opts.userId && opts.submittedBy && opts.userId === opts.submittedBy) return false;
  return true;
};

/** Field technicians edit only their own records; researcher/admin any. */
export const canEditRecord = (
  role: Role,
  opts: { userId?: string | null; createdBy?: string | null } = {},
): boolean => {
  if (role === "admin" || role === "researcher") return true;
  if (role !== "field_technician") return false;
  // Demo mode (no ids): single-browser data is the user's own.
  if (!opts.userId) return true;
  return opts.createdBy === opts.userId;
};

/** Role assignment is admin-only; the first admin is set by SQL. */
export const canManageRoles = (role: Role): boolean => role === "admin";

/** Routes a public visitor may open when the backend is configured. */
export const PUBLIC_PATHS = ["/", "/map", "/literature", "/login", "/auth/callback"] as const;

export const isPublicPath = (pathname: string): boolean =>
  (PUBLIC_PATHS as readonly string[]).includes(pathname);

/** Map a profiles.role value (possibly null/unassigned) to a UI role. */
export const roleFromProfile = (value: string | null | undefined): Role =>
  value === "admin" || value === "researcher" ||
  value === "field_technician" || value === "reviewer"
    ? value
    : "public";
