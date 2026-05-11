import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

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
    const email = claims.claims.email as string;

    const admin = createClient(supabaseUrl, service);

    // Rate-limit: max 3 in last 15 min
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await admin.from("email_verification_codes").select("*", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
    if ((count ?? 0) >= 3) return new Response(JSON.stringify({ error: "Too many requests, try again later" }), { status: 429, headers: corsHeaders });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const code_hash = await sha256(code);
    const expires_at = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { error: insErr } = await admin.from("email_verification_codes").insert({ user_id: userId, email, code_hash, expires_at });
    if (insErr) throw insErr;

    // Try to send via send-transactional-email if available; fall back to dev mode (return code)
    let devCode: string | null = code; // dev fallback by default
    try {
      const r = await admin.functions.invoke("send-transactional-email", {
        body: {
          templateName: "verification-code",
          recipientEmail: email,
          idempotencyKey: `verify-${userId}-${Date.now()}`,
          templateData: { code },
        },
      });
      if (!r.error) devCode = null;
    } catch { /* keep devCode */ }

    return new Response(JSON.stringify({ ok: true, devCode }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
