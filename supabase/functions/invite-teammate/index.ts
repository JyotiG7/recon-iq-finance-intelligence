import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  role: z.enum(["admin", "member", "viewer"]),
});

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

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: parsed.error.flatten().fieldErrors }), { status: 400, headers: corsHeaders });

    const admin = createClient(supabaseUrl, service);
    const { data: prof } = await admin.from("profiles").select("active_organization_id").eq("id", userId).maybeSingle();
    if (!prof?.active_organization_id) return new Response(JSON.stringify({ error: "No active organization" }), { status: 400, headers: corsHeaders });
    const orgId = prof.active_organization_id;

    const { data: mem } = await admin.from("organization_members").select("role").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
    if (!mem || (mem.role !== "owner" && mem.role !== "admin")) return new Response(JSON.stringify({ error: "Only owners/admins can invite" }), { status: 403, headers: corsHeaders });

    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const { data: inv, error: insErr } = await admin.from("org_invitations").insert({
      organization_id: orgId, email: parsed.data.email, role: parsed.data.role, token, invited_by: userId,
    }).select("id, token").single();
    if (insErr) throw insErr;

    return new Response(JSON.stringify({ ok: true, token: inv.token, id: inv.id }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
