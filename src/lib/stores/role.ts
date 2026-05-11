import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Role } from "../types";

const ROLE_META: Record<Role, { label: string; description: string; landing: string; initials: string; tone: string }> = {
  cfo:        { label: "CFO",                 description: "Executive close oversight",       landing: "/",            initials: "PM", tone: "from-violet-500 to-indigo-500" },
  controller: { label: "Controller",          description: "Approvals & compliance",          landing: "/",            initials: "SR", tone: "from-blue-500 to-cyan-500" },
  manager:    { label: "Finance Manager",     description: "Team workload & periods",         landing: "/reconciliations", initials: "JP", tone: "from-emerald-500 to-teal-500" },
  analyst:    { label: "Reconciliation Analyst", description: "Matching & exceptions",        landing: "/exceptions",  initials: "AK", tone: "from-fuchsia-500 to-pink-500" },
  auditor:    { label: "Auditor",             description: "Read-only audit trail",           landing: "/audit",       initials: "AU", tone: "from-amber-500 to-orange-500" },
};

type Action =
  | "run_match"
  | "approve_exception"
  | "reject_exception"
  | "upload_file"
  | "edit_settings"
  | "export_audit"
  | "view_audit"
  | "view_compliance"
  | "view_executive";

const PERMISSIONS: Record<Role, Action[]> = {
  cfo:        ["approve_exception", "view_audit", "view_compliance", "view_executive", "export_audit"],
  controller: ["approve_exception", "reject_exception", "run_match", "upload_file", "view_audit", "view_compliance", "export_audit"],
  manager:    ["run_match", "upload_file", "view_audit", "view_compliance"],
  analyst:    ["run_match", "upload_file"],
  auditor:    ["view_audit", "export_audit"],
};

interface RoleState {
  role: Role;
  setRole: (r: Role) => void;
}

export const useRole = create<RoleState>()(
  persist(
    (set) => ({
      role: "cfo",
      setRole: (role) => set({ role }),
    }),
    { name: "reconiq-role" },
  ),
);

export const roleMeta = (r: Role) => ROLE_META[r];
export const allRoles: Role[] = ["cfo", "controller", "manager", "analyst", "auditor"];
export const can = (r: Role, action: Action) => PERMISSIONS[r].includes(action);
