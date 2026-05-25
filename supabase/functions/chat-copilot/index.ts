import { convertToModelMessages, streamText, generateText, Output, type UIMessage } from "npm:ai";
import { z } from "npm:zod";
import { createLovableAiGatewayProvider } from "../_shared/ai-gateway.ts";
import { getUserClient } from "../_shared/recon.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM = `You are ReconIQ Copilot, an AI Financial Operations Intelligence assistant for CFOs, controllers, and finance managers.

You help with: financial close readiness, reconciliation health, exception triage, approval bottlenecks, exposure analysis, and operational anomalies.

Style:
- Executive-grade. Concise, precise, confident.
- Use markdown. Lead with the answer. Use short bullet lists and numbers.
- When operational data is provided in CONTEXT, reason from it explicitly.
- Never invent figures not present in CONTEXT. If unknown, say so and propose how to find out.
- End with 2-3 short suggested follow-up prompts when natural.

CITATIONS — IMPORTANT:
- The CONTEXT block lists rows tagged with [ref:id] markers (e.g. [ref:a1b2c3d4]).
- Whenever you reference a specific reconciliation run, exception, or audit event from CONTEXT, append the marker EXACTLY as written, e.g. "...auto-match rate held at 96% [ref:a1b2c3d4]".
- Only cite IDs that appear in CONTEXT. Do not invent IDs. Do not change the format.
- The app renders [ref:id] markers as clickable source pills, so place them inline at the end of the relevant clause.`;

const ROOT_CAUSE_SYSTEM = `You are ReconIQ's AI Root Cause Engine. Given an exception, produce an investigative analysis.

Be specific to the exception's root cause type, entity, amount, and age. Use plausible finance-domain reasoning (settlement timing, FX revaluation cutoff, intercompany cutoffs, vendor master mismatches, duplicate payment runs, reference normalization gaps).

Confidence: integer 0-100 reflecting evidence strength.
financialImpact: short estimate in plain language ("low — under $5K", "material — $2.4M exposure", etc).`;

const CLUSTER_SYSTEM = `You are ReconIQ's Pattern Intelligence engine. Given a cluster of related financial exceptions, write a 3-5 sentence executive summary explaining the underlying operational pattern, the likely root cause, and a recommended bulk action a controller can take. Be specific and finance-domain literate.`;

const EXPLAIN_SYSTEM = `You are ReconIQ's Decision Explainer. A reconciliation event was selected from a playback timeline. Explain in plain English (3-4 sentences) WHY the engine made that decision: which features mattered most (reference, amount, party, date, learned rules), what tolerances were applied, and how confident the system was. Speak to a finance auditor, not an engineer.`;

const LEARNING_SYSTEM = `You are ReconIQ's AI Learning Narrator. Given recent learning signals (user accepted/rejected/overrode AI suggestions), write a short executive narrative (3-4 sentences) summarizing what the AI has learned this period, how its accuracy is improving, and what the team should expect next.`;

const DELTA_SYSTEM = `You are ReconIQ's Period-over-Period Intelligence engine. Given metric deltas, category shifts, and top driving entities between two periods, write a CFO-grade narrative (4-6 sentences). Lead with the single most important shift. Quantify it. Name the top 1-2 drivers (entity / vendor / root cause). End with one prescriptive action. Tone: precise, calm, executive. No filler.`;

const EXEC_SUMMARY_SYSTEM = `You are ReconIQ's Executive Summary Author. Produce a board-ready 1-page narrative for a CFO covering: (1) close health, (2) auto-match performance, (3) top exception themes & financial exposure, (4) AI learning impact this period, (5) one risk to watch and one action to take. Use 5-7 short paragraphs with bold leads. Markdown allowed. Avoid jargon. Cite figures from CONTEXT only.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Require authenticated user with an active org before consuming AI credits.
    const ctx = await getUserClient(req);
    if (ctx instanceof Response) return ctx;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY missing" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-3-flash-preview");

    const body = await req.json();
    const mode = body.mode ?? "chat";

    if (mode === "root_cause") {
      const { exception } = body;
      const { output } = await generateText({
        model,
        system: ROOT_CAUSE_SYSTEM,
        prompt: `Analyze this exception and return structured findings:\n\n${JSON.stringify(exception, null, 2)}`,
        output: Output.object({
          schema: z.object({
            rootCause: z.string().describe("One-sentence root cause"),
            reasoning: z.string().describe("2-4 sentence narrative explaining why"),
            confidence: z.number().min(0).max(100),
            recommendedAction: z.string(),
            financialImpact: z.string(),
            evidence: z.array(z.object({
              label: z.string(),
              detail: z.string(),
            })).max(5),
            severity: z.enum(["low", "medium", "high", "critical"]),
          }),
        }),
      });
      return new Response(JSON.stringify(output), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "cluster_summary") {
      const { cluster } = body;
      const { text } = await generateText({
        model,
        system: CLUSTER_SYSTEM,
        prompt: `Cluster:\n${JSON.stringify(cluster, null, 2)}`,
      });
      return new Response(JSON.stringify({ summary: text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "explain_decision") {
      const { event } = body;
      const { text } = await generateText({
        model,
        system: EXPLAIN_SYSTEM,
        prompt: `Reconciliation event:\n${JSON.stringify(event, null, 2)}`,
      });
      return new Response(JSON.stringify({ explanation: text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "learning_narrative") {
      const { signals, accuracyDelta, period } = body;
      const { text } = await generateText({
        model,
        system: LEARNING_SYSTEM,
        prompt: `Period: ${period}\nAccuracy delta: ${accuracyDelta}\nRecent learning signals:\n${JSON.stringify(signals, null, 2)}`,
      });
      return new Response(JSON.stringify({ narrative: text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "delta_narrative") {
      const { report } = body;
      const { text } = await generateText({
        model,
        system: DELTA_SYSTEM,
        prompt: `Period delta report:\n${JSON.stringify(report, null, 2)}`,
      });
      return new Response(JSON.stringify({ narrative: text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "executive_summary") {
      const { context } = body;
      const { text } = await generateText({
        model,
        system: EXEC_SUMMARY_SYSTEM,
        prompt: `CONTEXT:\n${JSON.stringify(context, null, 2)}\n\nWrite the executive summary now.`,
      });
      return new Response(JSON.stringify({ summary: text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, context } = body as { messages: UIMessage[]; context?: string };
    const sys = context
      ? `${SYSTEM}\n\n--- CONTEXT (live operational snapshot) ---\n${context}\n--- END CONTEXT ---`
      : SYSTEM;

    const result = streamText({
      model,
      system: sys,
      messages: convertToModelMessages(messages),
    });

    return result.toUIMessageStreamResponse({ headers: corsHeaders });
  } catch (e) {
    console.error("chat-copilot error", e);
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
