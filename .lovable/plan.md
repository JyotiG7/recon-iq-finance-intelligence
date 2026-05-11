## Goal
Produce a complete, technically-detailed inventory of every ReconIQ feature shipped so far, and deliver it in three formats: (1) a chat summary, (2) downloadable artifacts in `/mnt/documents/`, and (3) a new "Complete platform" section on the public landing page.

## Source of truth (already audited)
- 13 routes in `src/App.tsx` (Landing, Auth, AuthCallback, AcceptInvite, VerifyEmail, KycForm, Dashboard, Reconciliations, ReconciliationEngine, Exceptions, UploadCenter, AuditTrail, Team, Settings, ComingSoon)
- 7 edge functions: `submit-demo-request`, `send-verification-code`, `verify-code`, `submit-kyc`, `invite-teammate`, `accept-invite`, `get-invite`
- 11 Supabase tables with RLS, 6 SECURITY DEFINER helper functions, `handle_new_user` auto-provisioning trigger
- AI/recon engine code under `src/lib/recon/*` (parseFile, mapColumns, normalize, similarity, match, validate, types)
- Lovable Cloud auth incl. Google OAuth, email-code verification, KYC gating, org/role gating
- shadcn UI, framer-motion, design tokens via `index.css` + `tailwind.config.ts`

## Deliverables

### 1. Chat summary
Grouped feature inventory posted directly in chat, organized by:
- Marketing surface (landing, BookDemoModal, hero visual, KPI/heatmap, social proof, CTAs)
- Authentication & onboarding (email/password, Google OAuth, email-code verification, KYC submission, gating in `RequireAuth`)
- Multi-tenant org model (auto-provisioned org on signup, members table, role hierarchy owner→admin→member→viewer, invitations + `accept-invite` flow)
- Reconciliation engine (Smart Upload with column auto-mapping & validation, AI Match Engine with exact/fuzzy/many-to-many/suggested matches, confidence scoring, variance + FX-aware logic, run history)
- Exception management (priority, status, root cause, AI suggestion, approval chain, comments/attachments)
- Executive dashboard (close readiness, exposure, SLA, risk heatmap)
- Audit trail (per-org events, RLS-scoped read/insert)
- Team management (invite, role assignment, accept-invite tokens with expiry)
- Settings & RBAC (`useRole` + `can`)
- Governance: RLS on every table, KYC-gated writes via `is_kyc_verified()`, audit logging
- Design system (HSL semantic tokens, dark theme, framer-motion, command palette, sidebar, top bar, theme provider)
- Coming-soon stubs (AI Copilot, Risk Intelligence, ERP Integrations, Reports)

### 2. Downloadable artifacts
Generate two files in `/mnt/documents/`:
- `ReconIQ_Features.md` — full Markdown spec with sections matching the chat summary plus a "Backend topology" appendix (tables, RLS policies, edge functions, helper functions).
- `ReconIQ_Features.pdf` — rendered via `reportlab` Platypus (US Letter, Arial, sectioned headings, bullet lists). QA every page by converting with `pdftoppm` and inspecting before delivering.
Both surfaced via `<lov-artifact>` tags.

### 3. Landing page "Complete platform" section
Add a new section to `src/pages/Landing.tsx` (placed between the existing `#enterprise` Enterprise Features section and the Social Proof section), id=`platform`. Also add a "Platform" link to the top nav.
- 4-column grid (responsive: 1/2/4) of capability groups, each with a Lucide icon, title, and 4–6 bullet items, using existing semantic tokens (`bg-surface-1`, `border-border/70`, `text-accent-ai`).
- Groups: Reconciliation Engine, Exceptions & Approvals, Multi-tenant & RBAC, Onboarding & KYC, Audit & Governance, Executive Dashboard, Smart Upload, Roadmap (Coming soon).
- No new dependencies. Pure presentation; no business logic changes.

## Technical notes
- Landing change is frontend-only — no schema, no edge function, no auth changes.
- PDF generation uses `python3` + `reportlab` already available in the sandbox; no installs needed.
- Mandatory visual QA on the PDF (`pdftoppm -jpeg -r 150`) before emitting the artifact tag.
- File naming uses `_v1` so future revisions can use `_v2`.

## Out of scope
- No new product features, copy rewrites of existing sections, or design system changes.
- No changes to RLS, edge functions, or DB schema.