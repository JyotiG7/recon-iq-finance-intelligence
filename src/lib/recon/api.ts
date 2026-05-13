// Thin client wrappers around ReconIQ backend edge functions.
import { supabase } from "@/integrations/supabase/client";

export async function ingestTransactions(input: {
  side: "A" | "B";
  source_file: string;
  sheet_name?: string;
  mapping?: Record<string, string>;
  rows: Record<string, unknown>[];
}) {
  const { data, error } = await supabase.functions.invoke("ingest-transactions", { body: input });
  if (error) throw error;
  return data as { upload_version_id: string; total: number; inserted: number; duplicates: number; invalid: { rowIndex: number; reason: string }[] };
}

export async function listRules() {
  const { data, error } = await supabase.functions.invoke("rules-crud", { body: { op: "list" } });
  if (error) throw error;
  return (data as { rules: unknown[] }).rules;
}

export async function saveRule(rule: Record<string, unknown>) {
  const op = rule.id ? "update" : "create";
  const { data, error } = await supabase.functions.invoke("rules-crud", { body: { op, rule } });
  if (error) throw error;
  return (data as { rule: unknown }).rule;
}

export async function toggleRule(id: string, active: boolean) {
  const { data, error } = await supabase.functions.invoke("rules-crud", { body: { op: "toggle", id, active } });
  if (error) throw error;
  return (data as { rule: unknown }).rule;
}

export async function deleteRule(id: string) {
  const { error } = await supabase.functions.invoke("rules-crud", { body: { op: "delete", id } });
  if (error) throw error;
}

export async function runReconciliation() {
  const { data, error } = await supabase.functions.invoke("reconcile-run", { body: {} });
  if (error) throw error;
  return data as { matches: number; exceptions: number; rules_evaluated: number; avg_confidence: number };
}

export async function approveMatch(match_id: string, comment?: string) {
  const { error } = await supabase.functions.invoke("match-actions", { body: { match_id, action: "approve", comment } });
  if (error) throw error;
}

export async function rejectMatch(match_id: string, comment?: string) {
  const { error } = await supabase.functions.invoke("match-actions", { body: { match_id, action: "reject", comment } });
  if (error) throw error;
}

export async function commentMatch(match_id: string, comment: string) {
  const { error } = await supabase.functions.invoke("match-actions", { body: { match_id, action: "comment", comment } });
  if (error) throw error;
}

export async function explainMatch(id: string) {
  // GET via invoke uses POST by default; build URL manually
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/matches-explain?id=${encodeURIComponent(id)}`;
  const { data: session } = await supabase.auth.getSession();
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${session.session?.access_token ?? ""}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
  });
  if (!res.ok) throw new Error(`explain failed: ${res.status}`);
  return res.json();
}

export async function getDashboard() {
  const { data, error } = await supabase.functions.invoke("dashboard", { body: {} });
  if (error) throw error;
  return data as {
    transactions: { total: number; matched: number; exception: number; open: number };
    auto_match_pct: number;
    completion_pct: number;
    aging: Record<string, number>;
    matches: { by_status: Record<string, number>; avg_confidence: number; total: number };
    exceptions: { total: number; by_category: Record<string, number> };
    rule_health: Array<{
      rule_id: string; name: string; active: boolean; priority: number;
      uses: number; accepts: number; rejects: number; overrides: number;
      success_rate: number; override_rate: number; avg_confidence: number;
      score: number; band: string; flags: string[]; last_used_at: string | null;
    }>;
  };
}
