## Goal

Make the **PENDING** KYC badge in the organizations table self-explanatory, so users understand it means "submitted, waiting for super-admin review" rather than "something is broken".

## Why it's pending today

Looking at `supabase/functions/submit-kyc/index.ts`:

```ts
// All KYC submissions go to "pending" and must be reviewed by a super-admin.
// Owners cannot self-approve their own organization's KYC.
```

Every submission is forced into `pending` until a super-admin approves it on `/super-admin`. For your account, `VS Holdings Limited` and `VS Retail Limited` each have multiple `pending` submissions with `reviewed_at = NULL` — they have simply never been reviewed.

## Changes (frontend only, in `src/pages/Organizations.tsx`)

### 1. Fetch latest submission timestamp per org

In the existing `org_kyc_submissions` query inside the membership loader (around lines 219–226), also capture the most recent `created_at` per org alongside `tax_id`:

```ts
const submittedByOrg: Record<string, string> = {};
for (const row of (kyc ?? []) as any[]) {
  if (!taxByOrg[row.organization_id]) taxByOrg[row.organization_id] = row.tax_id;
  if (!submittedByOrg[row.organization_id]) submittedByOrg[row.organization_id] = row.created_at;
}
```

Add `kyc_submitted_at?: string | null` to `OrgRow` and populate it when building `list`.

### 2. Pending badge with tooltip + inline hint

Replace the plain badge cell (line 701–703):

```tsx
<td className="px-4 py-3">
  <TooltipProvider delayDuration={150}>
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border cursor-help", kycTone[r.kyc_status])}>
          {r.kyc_status === "pending" && <Clock className="size-3" />}
          {r.kyc_status}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-xs">
        {r.kyc_status === "pending" ? (
          <>
            <div className="font-medium mb-1">Awaiting review</div>
            <p className="text-muted-foreground">Your KYC submission is in the queue for a platform admin to review. You can read data but cannot create transactions, matches or rules until it is verified.</p>
            {r.kyc_submitted_at && <p className="mt-1 text-muted-foreground">Submitted {new Date(r.kyc_submitted_at).toLocaleString()}</p>}
          </>
        ) : r.kyc_status === "verified" ? "Verified by platform admin."
          : r.kyc_status === "rejected" ? "Rejected — please resubmit from Onboarding › KYC."
          : "Not submitted yet."}
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
  {r.kyc_status === "pending" && (
    <div className="text-[10.5px] text-muted-foreground mt-1">Awaiting platform review</div>
  )}
</td>
```

Add `Clock` to the `lucide-react` import and `Tooltip*` to existing `@/components/ui/tooltip` import if not already there.

### 3. Same treatment for the active-org KYC chip (line ~481)

Append "Awaiting review" subtext under the chip when `activeOrg.kyc_status === "pending"` so the top-of-page state matches the table.

## Out of scope

- No DB / RLS / edge-function changes.
- No auto-cleanup of duplicate pending submissions.
- No super-admin approval action (option 1 from the previous turn).

## Verification

- Reload `/app/organizations`: VS Holdings & VS Retail rows show PENDING + clock icon, "Awaiting platform review" under, hover reveals "Submitted <date>".
- Verified orgs show no extra subtext, tooltip says "Verified by platform admin."
