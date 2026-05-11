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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, service);

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: "Bad token" }), { status: 400, headers: corsHeaders });

    const { data: inv } = await admin.from("org_invitations").select("id, email, role, organization_id, expires_at, accepted_at").eq("token", parsed.data.token).maybeSingle();
    if (!inv || inv.accepted_at || new Date(inv.expires_at) < new Date()) {
      return new Response(JSON.stringify({ error: "Invalid or expired" }), { status: 404, headers: corsHeaders });
    }
    const { data: org } = await admin.from("organizations").select("name").eq("id", inv.organization_id).maybeSingle();
    return new Response(JSON.stringify({ invite: { ...inv, org_name: org?.name } }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
