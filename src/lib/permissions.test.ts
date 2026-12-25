import { describe, expect, it } from "vitest";
import {
  canCreateFieldData, canEditRecord, canManageRoles, canVerify,
  canViewFarmData, isPublicPath, roleFromProfile,
} from "./permissions";
import type { Role } from "./types";

const ROLES: Role[] = ["admin", "researcher", "field_technician", "reviewer", "public"];

describe("role permissions (mirror RLS policies)", () => {
  it("public never sees farm-level data; every account role can", () => {
    expect(ROLES.map(canViewFarmData)).toEqual([true, true, true, true, false]);
  });

  it("only admin/researcher/technician create field data; reviewer never submits", () => {
    expect(ROLES.map(canCreateFieldData)).toEqual([true, true, true, false, false]);
  });

  it("only admin/reviewer verify", () => {
    expect(ROLES.map((r) => canVerify(r))).toEqual([true, false, false, true, false]);
  });

  it("nobody verifies their own submission", () => {
    expect(canVerify("reviewer", { userId: "u1", submittedBy: "u1" })).toBe(false);
    expect(canVerify("admin", { userId: "u1", submittedBy: "u1" })).toBe(false);
    expect(canVerify("reviewer", { userId: "u1", submittedBy: "u2" })).toBe(true);
    // Demo mode: no ids, role check only (database enforces ownership).
    expect(canVerify("reviewer", {})).toBe(true);
  });

  it("technician edits only own records; researcher/admin any; reviewer/public none", () => {
    expect(canEditRecord("field_technician", { userId: "u1", createdBy: "u1" })).toBe(true);
    expect(canEditRecord("field_technician", { userId: "u1", createdBy: "u2" })).toBe(false);
    expect(canEditRecord("researcher", { userId: "u1", createdBy: "u2" })).toBe(true);
    expect(canEditRecord("admin", { userId: "u1", createdBy: "u2" })).toBe(true);
    expect(canEditRecord("reviewer", { userId: "u1", createdBy: "u1" })).toBe(false);
    expect(canEditRecord("public", { userId: "u1", createdBy: "u1" })).toBe(false);
  });

  it("role management is admin-only (no self-claimed admin)", () => {
    expect(ROLES.map(canManageRoles)).toEqual([true, false, false, false, false]);
  });

  it("unassigned/unknown profile role degrades to public, never to a grant", () => {
    expect(roleFromProfile(null)).toBe("public");
    expect(roleFromProfile(undefined)).toBe("public");
    expect(roleFromProfile("superuser")).toBe("public");
    expect(roleFromProfile("field_technician")).toBe("field_technician");
  });

  it("public paths are dashboard, map, literature and auth only", () => {
    for (const p of ["/", "/map", "/literature", "/login", "/auth/callback"])
      expect(isPublicPath(p)).toBe(true);
    for (const p of ["/farms", "/survey", "/verification", "/risk", "/recommendations", "/reports", "/team"])
      expect(isPublicPath(p)).toBe(false);
  });
});
