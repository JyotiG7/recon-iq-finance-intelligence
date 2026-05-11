import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({ token: z.string().min(8).max(128) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: claims, error: cErr } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (cErr || !claims?.claims) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    const userId = claims.claims.sub as string;
    const userEmail = (claims.claims.email as string)?.toLowerCase();

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: "Bad token" }), { status: 400, headers: corsHeaders });

    const admin = createClient(supabaseUrl, service);
    const { data: inv } = await admin.from("org_invitations").select("id, email, role, organization_id, expires_at, accepted_at").eq("token", parsed.data.token).maybeSingle();
    if (!inv || inv.accepted_at || new Date(inv.expires_at) < new Date()) return new Response(JSON.stringify({ error: "Invalid or expired" }), { status: 404, headers: corsHeaders });
    if (inv.email.toLowerCase() !== userEmail) return new Response(JSON.stringify({ error: "This invitation is for a different email" }), { status: 403, headers: corsHeaders });

    // upsert membership
    await admin.from("organization_members").upsert({ organization_id: inv.organization_id, user_id: userId, role: inv.role }, { onConflict: "organization_id,user_id" });
    await admin.from("org_invitations").update({ accepted_at: new Date().toISOString(), accepted_by: userId }).eq("id", inv.id);
    await admin.from("profiles").update({ active_organization_id: inv.organization_id }).eq("id", userId);
    await admin.from("audit_events").insert({ organization_id: inv.organization_id, actor: userId, action: "team.joined", target: userId });

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
