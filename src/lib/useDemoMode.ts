import { useAuth } from "@/app/AuthProvider";

/**
 * Returns true when the signed-in profile has been flagged as a demo account
 * (profiles.is_demo = true). Use this to gate any UI driven by `src/lib/mock/data`.
 * Real users (including the workspace owner) should never see Acme/demo content.
 */
export function useDemoMode(): boolean {
  const { profile } = useAuth();
  return profile?.is_demo === true;
}
