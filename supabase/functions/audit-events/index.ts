import { getServiceClient, getUserClient, json } from "../_shared/recon.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return json({ ok: true });
  }
  if (req.method !== "GET") {
    return json({ error: "method not allowed" }, 405);
  }

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { orgId } = ctx;
  const svc = getServiceClient();

  const { data, error } = await svc
    .from("audit_events")
    .select("id, action, target, details, created_at, actor, actor_label, organization_id")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) return json({ error: error.message }, 500);
  return json({ events: data ?? [] });
});
