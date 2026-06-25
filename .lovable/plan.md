
# Trust & Security Page

A public, app-owned page at `/trust` that gives prospects and clients a clear, honest summary of how ReconIQ protects their data — based on controls actually enabled in this app.

## What it will say

Each section uses factual, review-safe wording. No certification claims, no "verified by Lovable" badges, no absolute guarantees.

1. **Header + qualifier**
   "Maintained by FICXIT to answer common security and privacy questions about ReconIQ. This page describes controls in place today; it is not a third-party certification."

2. **Identity & access**
   - Email/password and Google sign-in
   - Email verification required before KYC
   - Organization-scoped access with roles: owner, admin, member, viewer
   - Super-admin role separated into its own `platform_roles` table (no privilege escalation via profile edits)
   - Session handling via managed auth provider

3. **Data isolation (multi-tenant)**
   - Row-Level Security enabled on every customer table (organizations, members, transactions, reconciliations, matches, exceptions, audit events, KYC, etc.)
   - All access mediated by `is_org_member`, `has_org_role_at_least`, `current_org_id`, `is_super_admin` security-definer functions
   - Active organization scoping enforced server-side, not just in the UI

4. **KYC & organization verification**
   - KYC submission workflow with `unsubmitted → pending → verified → rejected` states
   - Sensitive actions gated by `is_kyc_verified`

5. **Audit trail**
   - `audit_events` table records actor, action, target, details
   - Org metadata changes captured automatically via DB trigger (before/after diffs)
   - Visible to org admins; full platform view restricted to super-admins

6. **Infrastructure & encryption (platform facts)**
   - Hosted on Lovable Cloud (managed Supabase + Postgres)
   - TLS in transit; encryption at rest provided by the managed database
   - Secrets stored in managed secret store, never in the repo or client bundle
   - Edge Functions for privileged operations (invites, KYC submit, reconciliation runs, SEO/admin reports)

7. **Third-party subprocessors**
   - Lovable Cloud (hosting, database, auth, functions, storage)
   - Google (OAuth sign-in, Search Console integration for admin SEO reporting)
   - Lovable AI Gateway (AI features: copilot, match explanations, learning)
   - Note: list reflects current integrations; updates will be reflected here.

8. **Data handling**
   - Customer-uploaded transaction files processed for reconciliation only
   - No selling of customer data; no advertising trackers in app
   - Retention and deletion: data retained for the life of the organization; deletion on request via the listed security contact

9. **Responsible disclosure & contact**
   - Security contact email (placeholder — you'll confirm the address)
   - Encourages coordinated disclosure; commits to acknowledging reports

10. **Shared responsibility**
    Short table: what Lovable Cloud provides, what FICXIT operates, what the customer is responsible for (credential hygiene, role assignment, KYC accuracy).

11. **Footer note**
    Last updated date + link back to landing and to a contact form/email.

## Technical details

- New route: `src/pages/Trust.tsx`, registered in `src/App.tsx` as a public route (same pattern as `Landing`, `Sitemap`).
- Linked from the landing page footer and `public/sitemap.xml`.
- SEO: `<title>` ~ "Trust & Security — ReconIQ", meta description &lt;160 chars, single H1, JSON-LD `WebPage`, canonical tag.
- Built entirely from existing FICXIT design tokens (teal primary, violet accent, Space Grotesk display, Inter body, `rounded-xl` cards, `shadow-card`). No new fonts, no new palette.
- Layout: hero with qualifier → grid of token-styled cards per section → subprocessors table → shared-responsibility table → contact block.
- All facts above are derived from this codebase (RLS policies, role tables, edge functions, connectors, auth config). No claims about SOC 2 / ISO / GDPR / HIPAA / "no vulnerabilities" / E2E encryption.

## Inputs I'll need from you before publishing

To keep the page accurate I will leave clearly-marked placeholders for:

1. **Security contact email** (e.g. `security@ficxit.com`)
2. **Legal entity name** to appear in the qualifier (assumed: "FICXIT" — confirm)
3. **Data retention policy** wording (default proposed: "retained for the life of the organization; deleted on written request within 30 days")
4. Whether you want a **"Request our DPA"** call-to-action (yes/no)

I'll ship the page with sensible defaults and you can tweak those four items after review.
