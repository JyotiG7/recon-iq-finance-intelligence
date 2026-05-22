// Create a new organization owned by the calling user.
// Uses service role to bypass the (intentionally absent) INSERT policy on organizations.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "org";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "missing_auth" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: u, error: ue } = await userClient.auth.getUser();
    if (ue || !u?.user) {
      return new Response(JSON.stringify({ error: "invalid_token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const uid = u.user.id;

    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const setActive = body.set_active !== false;
    if (!name || name.length < 2 || name.length > 80) {
      return new Response(JSON.stringify({ error: "invalid_name" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const slug = `${slugify(name)}-${uid.slice(0, 6)}`;

    const svc = createClient(url, service);
    const { data: org, error: oe } = await svc
      .from("organizations")
      .insert({ name, slug, created_by: uid })
      .select("id, name, slug, kyc_status")
      .single();
    if (oe || !org) {
      return new Response(JSON.stringify({ error: oe?.message ?? "insert_failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { error: me } = await svc
      .from("organization_members")
      .insert({ organization_id: org.id, user_id: uid, role: "owner" });
    if (me) {
      return new Response(JSON.stringify({ error: me.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (setActive) {
      await svc.from("profiles").update({ active_organization_id: org.id }).eq("id", uid);
    }

    await svc.from("audit_events").insert({
      organization_id: org.id,
      actor: uid,
      action: "organization.created",
      target: org.id,
      details: { name, slug },
    });

    return new Response(JSON.stringify({ organization: org }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
