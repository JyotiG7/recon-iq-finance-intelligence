import { getServiceClient, getUserClient, json, recordAuditEvent } from "../_shared/recon.ts";

interface WriteBody {
  action?: string;
  target?: string | null;
  details?: Record<string, unknown>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return json({ ok: true });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method not allowed" }, 405);
  }

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { orgId, userId } = ctx;
  const svc = getServiceClient();

  if (req.method === "POST") {
    const body = await req.json().catch(() => null) as WriteBody | null;
    if (!body?.action || typeof body.action !== "string") {
      return json({ error: "action required" }, 400);
    }
    await recordAuditEvent(orgId, userId, body.action, body.target ?? null, body.details ?? {});
    return json({ ok: true });
  }

  const { data, error } = await svc
    .from("audit_events")
    .select("id, action, target, details, created_at, actor, actor_label, organization_id")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) return json({ error: error.message }, 500);
  return json({ events: data ?? [] });
});
