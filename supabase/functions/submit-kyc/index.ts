import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DISPOSABLE = new Set(["mailinator.com","tempmail.com","guerrillamail.com","10minutemail.com","trashmail.com","yopmail.com"]);

const Body = z.object({
  legal_name: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  business_email_domain: z.string().trim().toLowerCase().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i),
  business_type: z.string().trim().min(2).max(60),
  tax_id: z.string().trim().max(40).optional().or(z.literal("")),
  description: z.string().trim().max(400).optional().or(z.literal("")),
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
    const f = parsed.data;
    if (DISPOSABLE.has(f.business_email_domain)) return new Response(JSON.stringify({ error: "Please use a real business domain" }), { status: 400, headers: corsHeaders });

    const admin = createClient(supabaseUrl, service);

    const { data: prof } = await admin.from("profiles").select("active_organization_id, email_verified_for_kyc").eq("id", userId).maybeSingle();
    if (!prof?.active_organization_id) return new Response(JSON.stringify({ error: "No active organization" }), { status: 400, headers: corsHeaders });
    if (!prof.email_verified_for_kyc) return new Response(JSON.stringify({ error: "Email not verified" }), { status: 400, headers: corsHeaders });

    const orgId = prof.active_organization_id;
    const { data: mem } = await admin.from("organization_members").select("role").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
    const isOwner = mem?.role === "owner";

    await admin.from("org_kyc_submissions").insert({
      organization_id: orgId, submitted_by: userId,
      legal_name: f.legal_name, country: f.country, business_email_domain: f.business_email_domain,
      business_type: f.business_type, tax_id: f.tax_id || null, description: f.description || null,
      status: isOwner ? "verified" : "pending",
      reviewed_by: isOwner ? userId : null, reviewed_at: isOwner ? new Date().toISOString() : null,
    });
    await admin.from("organizations").update({
      name: f.legal_name,
      kyc_status: isOwner ? "verified" : "pending",
      kyc_submitted_at: new Date().toISOString(),
      kyc_verified_at: isOwner ? new Date().toISOString() : null,
    }).eq("id", orgId);
    await admin.from("audit_events").insert({
      organization_id: orgId, actor: userId, actor_label: "owner",
      action: isOwner ? "kyc.verified" : "kyc.submitted", target: orgId, details: { country: f.country, type: f.business_type },
    });

    return new Response(JSON.stringify({ ok: true, status: isOwner ? "verified" : "pending" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
