import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UIMessage } from "ai";

interface CopilotState {
  open: boolean;
  messages: UIMessage[];
  setOpen: (v: boolean) => void;
  toggle: () => void;
  setMessages: (m: UIMessage[]) => void;
  clear: () => void;
}

export const useCopilot = create<CopilotState>()(
  persist(
    (set) => ({
      open: false,
      messages: [],
      setOpen: (open) => set({ open }),
      toggle: () => set((s) => ({ open: !s.open })),
      setMessages: (messages) => set({ messages }),
      clear: () => set({ messages: [] }),
    }),
    {
      name: "reconiq-copilot",
      partialize: (s) => ({ messages: s.messages }),
    },
  ),
);

export type TodayIntent = {
  id: string;
  label: string;
  description: string;
  icon: "close" | "exceptions" | "exposure" | "anomaly" | "report" | "approvals";
  prompt: string;
};

export const TODAY_INTENTS: TodayIntent[] = [
  {
    id: "close",
    label: "Drive the close",
    description: "Walk me through what's blocking financial close today.",
    icon: "close",
    prompt: "What's blocking the close right now? Give me the top 3 priorities I should action today, ranked by financial impact.",
  },
  {
    id: "exceptions",
    label: "Triage exceptions",
    description: "Show me the highest-priority exceptions to investigate.",
    icon: "exceptions",
    prompt: "Triage my open exceptions. Group them by likely root cause and tell me which to investigate first.",
  },
  {
    id: "exposure",
    label: "Review exposure",
    description: "Break down unresolved financial exposure by entity.",
    icon: "exposure",
    prompt: "What's our current unresolved financial exposure? Break it down by entity and severity.",
  },
  {
    id: "anomaly",
    label: "Spot anomalies",
    description: "Find unusual patterns across reconciliations today.",
    icon: "anomaly",
    prompt: "Detect any unusual patterns or anomalies across today's reconciliations and flag what needs attention.",
  },
  {
    id: "approvals",
    label: "Clear approvals",
    description: "Where are approval bottlenecks holding things up?",
    icon: "approvals",
    prompt: "Where are the approval bottlenecks slowing down the close, and who needs nudging?",
  },
  {
    id: "report",
    label: "Brief the CFO",
    description: "Generate an executive summary of operational health.",
    icon: "report",
    prompt: "Draft a concise CFO-ready briefing on reconciliation health, exposure, and close readiness for this period.",
  },
];

export const SUGGESTED_PROMPTS: { label: string; prompt: string }[] = [
  { label: "Why is close readiness low?", prompt: "Why is close readiness at 73%? Walk me through the primary drivers and what we should do first." },
  { label: "Highest-risk entities", prompt: "Show me the highest-risk entities right now and why they're at risk." },
  { label: "Approval bottlenecks", prompt: "Where are the approval bottlenecks slowing down the close?" },
  { label: "What changed since yesterday?", prompt: "What changed in our financial operations since yesterday? Give me a concise delta summary." },
  { label: "Summarize reconciliation health", prompt: "Give me an executive summary of reconciliation health for this period." },
  { label: "Unresolved exposure", prompt: "What's our unresolved financial exposure broken down by entity?" },
];
