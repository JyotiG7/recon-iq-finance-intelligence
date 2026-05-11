import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sha256(t: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const Body = z.object({ code: z.string().regex(/^\d{6}$/) });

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
    if (!parsed.success) return new Response(JSON.stringify({ error: "Invalid code" }), { status: 400, headers: corsHeaders });

    const admin = createClient(supabaseUrl, service);
    const code_hash = await sha256(parsed.data.code);
    const { data: row } = await admin
      .from("email_verification_codes")
      .select("id, expires_at, consumed_at, attempts")
      .eq("user_id", userId).eq("code_hash", code_hash)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();

    if (!row) {
      // bump attempts on most recent unconsumed code
      const { data: latest } = await admin.from("email_verification_codes").select("id, attempts").eq("user_id", userId).is("consumed_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (latest) await admin.from("email_verification_codes").update({ attempts: (latest.attempts ?? 0) + 1 }).eq("id", latest.id);
      return new Response(JSON.stringify({ error: "Incorrect code" }), { status: 400, headers: corsHeaders });
    }
    if (row.consumed_at) return new Response(JSON.stringify({ error: "Code already used" }), { status: 400, headers: corsHeaders });
    if (new Date(row.expires_at) < new Date()) return new Response(JSON.stringify({ error: "Code expired" }), { status: 400, headers: corsHeaders });
    if ((row.attempts ?? 0) >= 5) return new Response(JSON.stringify({ error: "Too many attempts" }), { status: 429, headers: corsHeaders });

    await admin.from("email_verification_codes").update({ consumed_at: new Date().toISOString() }).eq("id", row.id);
    await admin.from("profiles").update({ email_verified_for_kyc: true }).eq("id", userId);

    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: corsHeaders });
  }
});
