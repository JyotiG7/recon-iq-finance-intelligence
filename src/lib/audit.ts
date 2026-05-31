// Lightweight client-side audit helper. Posts to the `audit-events` edge
// function so server-side service role writes the row (bypasses RLS).
import { supabase } from "@/integrations/supabase/client";

export async function logAuditEvent(
  action: string,
  target: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  try {
    await supabase.functions.invoke("audit-events", {
      method: "POST",
      body: { action, target, details },
    });
  } catch (e) {
    console.error("[audit] post failed", e);
  }
}
