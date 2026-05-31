// Shared helpers for ReconIQ backend edge functions
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function getUserClient(req: Request): Promise<{ supabase: SupabaseClient; userId: string; orgId: string } | Response> {
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "missing authorization" }, 401);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data: u, error } = await supabase.auth.getUser();
  if (error || !u.user) return json({ error: "invalid token" }, 401);
  const { data: profile } = await supabase
    .from("profiles")
    .select("active_organization_id")
    .eq("id", u.user.id)
    .maybeSingle();
  const orgId = profile?.active_organization_id;
  if (!orgId) return json({ error: "no active organization" }, 400);
  return { supabase, userId: u.user.id, orgId };
}

export function getServiceClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

export async function recordAuditEvent(
  orgId: string,
  userId: string | null,
  action: string,
  target: string | null,
  details: Record<string, unknown> = {},
) {
  const svc = getServiceClient();
  const actorLabel = userId
    ? await svc.from("profiles").select("full_name, email").eq("id", userId).maybeSingle()
    : { data: null };
  const label = actorLabel.data?.full_name ?? actorLabel.data?.email ?? null;
  const { error } = await svc.from("audit_events").insert({
    organization_id: orgId,
    actor: userId,
    actor_label: label,
    action,
    target,
    details,
  });
  if (error) console.error("[audit] insert failed", error.message);
}

// --- Normalization (ported from src/lib/recon/normalize.ts) ---
export function normalizeReference(raw: unknown): string {
  if (raw == null) return "";
  let s = String(raw).toUpperCase().trim();
  s = s.replace(/^(INV|INVOICE|BILL|PAY|PAYMENT|REF|DOC|TXN|GLB|PO)[-_/#:\s]*/i, "");
  s = s.replace(/[#\s]/g, "");
  const installment = s.match(/^([A-Z0-9]+?)([A-Z])$/);
  if (installment && /\d/.test(installment[1])) s = installment[1];
  s = s.replace(/^0+(?=\d)/, "");
  return s;
}

export function normalizeAmount(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  let s = String(raw).trim();
  const negative = /^\(.*\)$/.test(s) || /-$/.test(s);
  s = s.replace(/[(),$£€₹\s]/g, "").replace(/-$/, "");
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return null;
  return negative && n > 0 ? -n : n;
}

export function normalizeDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && raw > 20000 && raw < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + raw * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    let [, a, b, y] = m;
    let yr = parseInt(y, 10);
    if (yr < 100) yr += 2000;
    const first = parseInt(a, 10);
    const second = parseInt(b, 10);
    const day = first > 12 ? first : second > 12 ? second : first;
    const mon = first > 12 ? second : second > 12 ? first : second;
    const d = new Date(Date.UTC(yr, mon - 1, day));
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

export async function dedupeHash(parts: (string | number | null | undefined)[]): Promise<string> {
  const data = new TextEncoder().encode(parts.map((p) => String(p ?? "")).join("|"));
  const buf = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
