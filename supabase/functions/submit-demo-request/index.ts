import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TEAM_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const work_email = String(body.work_email ?? "").trim().toLowerCase();
    const company = String(body.company ?? "").trim();
    const team_size = String(body.team_size ?? "").trim();
    const name = body.name ? String(body.name).trim().slice(0, 120) : null;
    const message = body.message ? String(body.message).trim().slice(0, 1000) : null;

    const errors: Record<string, string> = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const freeMail = /@(gmail|yahoo|hotmail|outlook|icloud|aol|proton(mail)?)\./i;
    if (!emailRe.test(work_email) || work_email.length > 255) errors.work_email = "Enter a valid work email";
    else if (freeMail.test(work_email)) errors.work_email = "Please use your work email address";
    if (!company || company.length > 200) errors.company = "Company is required";
    if (!TEAM_SIZES.includes(team_size)) errors.team_size = "Select a team size";

    if (Object.keys(errors).length) {
      return new Response(JSON.stringify({ error: "Validation failed", fields: errors }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { error } = await supabase.from("demo_requests").insert({
      work_email, company, team_size, name, message,
      source: "landing",
      user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
    });
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("submit-demo-request error", e);
    return new Response(JSON.stringify({ error: "Server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
