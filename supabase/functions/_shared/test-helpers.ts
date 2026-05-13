// Shared helpers for ReconIQ edge-function E2E tests.
// Reads creds from env (.env via dotenv loader in each test file).
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
export const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
export const TEST_EMAIL = Deno.env.get("TEST_USER_EMAIL") ?? "";
export const TEST_PASSWORD = Deno.env.get("TEST_USER_PASSWORD") ?? "";

export const NS = `e2e-${crypto.randomUUID().slice(0, 8)}`;

export function haveCreds(): boolean {
  return !!(SUPABASE_URL && SUPABASE_ANON_KEY && TEST_EMAIL && TEST_PASSWORD);
}

export async function signIn(): Promise<{ supabase: SupabaseClient; token: string; userId: string; orgId: string }> {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabase.auth.signInWithPassword({ email: TEST_EMAIL, password: TEST_PASSWORD });
  if (error || !data.session) throw new Error(`sign in failed: ${error?.message}`);
  const { data: profile } = await supabase.from("profiles").select("active_organization_id").eq("id", data.user.id).single();
  return { supabase, token: data.session.access_token, userId: data.user.id, orgId: profile!.active_organization_id! };
}

export async function callFn(name: string, token: string | null, init: { method?: string; body?: unknown; query?: Record<string, string> } = {}): Promise<{ status: number; body: any }> {
  const qs = init.query ? "?" + new URLSearchParams(init.query).toString() : "";
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}${qs}`, {
    method: init.method ?? "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, body };
}

export async function cleanup(supabase: SupabaseClient, orgId: string, sourceFile: string) {
  // Find upload versions for this namespace
  const { data: uvs } = await supabase.from("upload_versions").select("id").eq("organization_id", orgId).eq("source_file", sourceFile);
  const uvIds = (uvs ?? []).map((u) => u.id);
  if (uvIds.length) {
    const { data: txns } = await supabase.from("transactions").select("id").eq("organization_id", orgId).in("upload_version_id", uvIds);
    const txIds = (txns ?? []).map((t) => t.id);
    if (txIds.length) {
      await supabase.from("exceptions_v2").delete().in("transaction_id", txIds);
      const { data: matches } = await supabase.from("matches").select("id").eq("organization_id", orgId).overlaps("transaction_ids", txIds);
      const mIds = (matches ?? []).map((m) => m.id);
      if (mIds.length) {
        await supabase.from("match_actions").delete().in("match_id", mIds);
        await supabase.from("match_logs").delete().in("match_id", mIds);
        await supabase.from("matches").delete().in("id", mIds);
      }
      await supabase.from("transactions").delete().in("id", txIds);
    }
    await supabase.from("upload_versions").delete().in("id", uvIds);
  }
  // Test rules tagged with NS in name
  const { data: rules } = await supabase.from("rules").select("id").eq("organization_id", orgId).like("name", `${sourceFile}%`);
  const rIds = (rules ?? []).map((r) => r.id);
  if (rIds.length) {
    await supabase.from("rule_telemetry").delete().in("rule_id", rIds);
    await supabase.from("rule_logs").delete().in("rule_id", rIds);
    await supabase.from("rules").delete().in("id", rIds);
  }
}

export function sampleRows(prefix: string) {
  const sideA = [
    { reference: `${prefix}-INV-1001`, amount: 1500, date: "2026-01-15", entity: "ACME-US", party: "Vendor A" },
    { reference: `${prefix}-INV-1002`, amount: 2750.5, date: "2026-01-16", entity: "ACME-US", party: "Vendor B" },
    { reference: `${prefix}-INV-1003`, amount: 980, date: "2026-01-17", entity: "ACME-US", party: "Vendor C" },
    { reference: `${prefix}-ORPHAN-A`, amount: 100, date: "2026-01-20", entity: "ACME-US", party: "Vendor X" },
    { reference: "", amount: 50, date: "2026-01-21", entity: "ACME-US", party: "Bad" }, // invalid: missing ref
  ];
  const sideB = [
    { reference: `${prefix}-INV-1001`, amount: 1500, date: "2026-01-15", entity: "ACME-US", party: "Vendor A" },
    { reference: `${prefix}-INV-1002`, amount: 2750.5, date: "2026-01-17", entity: "ACME-US", party: "Vendor B" },
    { reference: `${prefix}-INV-1003`, amount: 981, date: "2026-01-17", entity: "ACME-US", party: "Vendor C" },
    { reference: `${prefix}-ORPHAN-B`, amount: 200, date: "2026-01-22", entity: "ACME-US", party: "Vendor Y" },
  ];
  return { sideA, sideB };
}
