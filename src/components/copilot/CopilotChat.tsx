import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { motion } from "framer-motion";
import {
  Bot,
  Send,
  Sparkles,
  Trash2,
  User,
  Square,
  Mic,
  MicOff,
  CalendarClock,
  AlertTriangle,
  ShieldAlert,
  Activity,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCopilot, SUGGESTED_PROMPTS, TODAY_INTENTS, type TodayIntent } from "@/lib/stores/copilot";
import { buildOperationalContext, type CopilotSource } from "@/lib/ai/context";
import { StreamingMarkdown } from "@/components/ai/StreamingMarkdown";
import { SuggestedPrompts } from "@/components/ai/SuggestedPrompts";
import { AiPulse } from "@/components/ai/AiPulse";
import { useSpeechRecognition } from "@/lib/hooks/useSpeechRecognition";
import { Link } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const INTENT_ICON: Record<TodayIntent["icon"], React.ComponentType<{ className?: string }>> = {
  close: CalendarClock,
  exceptions: AlertTriangle,
  exposure: ShieldAlert,
  anomaly: Activity,
  report: FileText,
  approvals: CheckCircle2,
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Working late";
}

export function CopilotChat({ variant = "dock" }: { variant?: "dock" | "page" }) {
  const persistedMessages = useCopilot((s) => s.messages);
  const setMessages = useCopilot((s) => s.setMessages);
  const clear = useCopilot((s) => s.clear);

  // Sources index for the latest assistant turn — keyed by short id used in [ref:id]
  const [sourcesIndex, setSourcesIndex] = useState<Record<string, CopilotSource>>({});

  const transport = useRef(
    new DefaultChatTransport({
      api: `${SUPABASE_URL}/functions/v1/chat-copilot`,
      headers: {
        Authorization: `Bearer ${ANON}`,
        apikey: ANON,
      },
      prepareSendMessagesRequest: async ({ messages }) => {
        const { context, sources } = await buildOperationalContext();
        // index sources for citation rendering on the next assistant message
        setSourcesIndex((prev) => {
          const next = { ...prev };
          for (const s of sources) next[s.id] = s;
          return next;
        });
        return { body: { messages, context } };
      },
    }),
  );

  const { messages, sendMessage, status, stop } = useChat({
    id: "reconiq-copilot",
    messages: persistedMessages,
    transport: transport.current,
  });

  useEffect(() => {
    setMessages(messages);
  }, [messages, setMessages]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const submit = (text?: string) => {
    const value = (text ?? draft).trim();
    if (!value || status === "streaming" || status === "submitted") return;
    sendMessage({ text: value });
    setDraft("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // Voice
  const baseDraftRef = useRef("");
  const voice = useSpeechRecognition({
    onResult: (text) => {
      const merged = (baseDraftRef.current ? baseDraftRef.current + " " : "") + text;
      setDraft(merged);
    },
    onFinal: (text) => {
      const merged = (baseDraftRef.current ? baseDraftRef.current + " " : "") + text;
      setDraft(merged);
      baseDraftRef.current = merged;
      requestAnimationFrame(() => inputRef.current?.focus());
    },
  });

  const toggleVoice = () => {
    if (voice.listening) {
      voice.stop();
      return;
    }
    baseDraftRef.current = draft.trim();
    voice.start();
  };

  const isLoading = status === "submitted" || status === "streaming";
  const empty = messages.length === 0;

  const greeting = useMemo(getGreeting, []);

  const nextIntents = useMemo(
    () => suggestNextIntents(messages, sourcesIndex),
    [messages, sourcesIndex],
  );

  return (
    <div className="flex h-full flex-col bg-surface-1">
      {/* Header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border shrink-0">
        <div className="size-7 rounded-md gradient-ai grid place-items-center shadow-elev">
          <Sparkles className="size-3.5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-sm">Finance Copilot</span>
            <AiPulse size={6} />
          </div>
          <div className="text-[10.5px] text-muted-foreground tabular">Live operational context · grounded in your close</div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={clear} title="Clear conversation">
            <Trash2 className="size-3.5" />
          </Button>
        )}
      </div>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
        {empty ? (
          <EmptyState onPick={(p) => submit(p)} variant={variant} greeting={greeting} />
        ) : (
          <div className={cn("px-4 py-4 space-y-5", variant === "page" && "max-w-3xl mx-auto px-6")}>
            {messages.map((m) => (
              <MessageRow key={m.id} message={m} sources={sourcesIndex} />
            ))}
            {status === "submitted" && (
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <AiPulse size={6} />
                <span className="ai-shimmer-text">Thinking…</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-border bg-surface-1 p-3 shrink-0">
        {!empty && nextIntents.length > 0 && (
          <div className={cn(variant === "page" && "max-w-3xl mx-auto")}>
            <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
              Suggested next
            </div>
            <IntentChips intents={nextIntents} onPick={(p) => submit(p)} className="mb-2" />
          </div>
        )}
        <div
          className={cn(
            "relative rounded-lg border bg-surface-2 transition-all",
            voice.listening
              ? "border-ai/60 ring-2 ring-ai/25 shadow-[0_0_0_4px_hsl(var(--ai)/0.08)]"
              : "border-border focus-within:border-ai/50 focus-within:ring-2 focus-within:ring-ai/15",
            variant === "page" && "max-w-3xl mx-auto",
          )}
        >
          <Textarea
            ref={inputRef}
            value={draft}
            placeholder={voice.listening ? "Listening… speak your command" : "Type or press the mic to speak — ask anything about close, exceptions, or exposure"}
            className="min-h-[64px] max-h-[180px] resize-none border-0 bg-transparent focus-visible:ring-0 text-[13.5px] pr-24 py-3"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            disabled={isLoading}
          />

          {voice.listening && (
            <div className="pointer-events-none absolute left-3 top-2 flex items-center gap-1.5 text-[10.5px] font-medium text-ai">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ai opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-ai" />
              </span>
              Listening
            </div>
          )}

          <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
            {voice.supported && (
              <Button
                size="icon"
                variant={voice.listening ? "default" : "outline"}
                className={cn(
                  "h-8 w-8",
                  voice.listening && "gradient-ai text-white border-0",
                )}
                onClick={toggleVoice}
                disabled={isLoading}
                title={voice.listening ? "Stop voice input" : "Speak your command"}
              >
                {voice.listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
              </Button>
            )}
            {isLoading ? (
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={stop} title="Stop">
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                size="icon"
                className="h-8 w-8 gradient-ai text-white border-0 hover:opacity-90 disabled:opacity-40"
                onClick={() => submit()}
                disabled={!draft.trim()}
                title="Send"
              >
                <Send className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground/70">
          <span>
            {voice.supported
              ? "Enter to send · Shift+Enter newline · Mic to speak"
              : "Enter to send · Shift+Enter for newline"}
          </span>
          <span className="font-mono">ReconIQ AI · gemini-3-flash</span>
        </div>
        {voice.error && (
          <div className="mt-1 text-[10px] text-destructive/80">Voice: {voice.error}</div>
        )}
      </div>
    </div>
  );
}

function MessageRow({
  message,
  sources,
}: {
  message: ReturnType<typeof useChat>["messages"][number];
  sources: Record<string, CopilotSource>;
}) {
  const isUser = message.role === "user";
  const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");

  // Find unique [ref:id] markers in the text and resolve to known sources
  const cited = useMemo(() => {
    const seen = new Set<string>();
    const out: CopilotSource[] = [];
    const re = /\[ref:([a-z0-9-]+)\]/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const id = m[1].toLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      const s = sources[id];
      if (s) out.push(s);
    }
    return out;
  }, [text, sources]);

  // Replace [ref:id] markers in markdown with a small inline footnote-style token
  // (we keep it inline so StreamingMarkdown handles whitespace cleanly)
  const rendered = useMemo(() => {
    if (!text) return "";
    return text.replace(/\[ref:([a-z0-9-]+)\]/gi, (_, id: string) => {
      const s = sources[id.toLowerCase()];
      if (!s) return "";
      const idx = cited.findIndex((c) => c.id === id.toLowerCase()) + 1;
      return ` \`[${idx}]\``;
    });
  }, [text, sources, cited]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}
    >
      <div className={cn(
        "size-7 shrink-0 rounded-md grid place-items-center text-white",
        isUser ? "bg-gradient-to-br from-blue-500 to-cyan-500" : "gradient-ai shadow-elev",
      )}>
        {isUser ? <User className="size-3.5" /> : <Bot className="size-3.5" />}
      </div>
      <div className={cn("min-w-0 flex-1", isUser && "flex justify-end")}>
        {isUser ? (
          <div className="inline-block max-w-[85%] rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap">
            {text}
          </div>
        ) : (
          <div className="rounded-xl">
            <StreamingMarkdown text={rendered} />
            {cited.length > 0 && <SourcesList items={cited} />}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const TYPE_LABEL: Record<CopilotSource["type"], string> = {
  run: "Reconciliation",
  exception: "Exception",
  audit: "Audit event",
};

function SourcesList({ items }: { items: CopilotSource[] }) {
  return (
    <div className="mt-3 pt-3 border-t border-border/60">
      <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
        Sources
      </div>
      <TooltipProvider delayDuration={150}>
        <div className="flex flex-wrap gap-1.5">
          {items.map((s, i) => {
            const inner = (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 hover:bg-surface-3 hover:border-ai/40 transition-colors px-2.5 py-1 text-[11px]">
                <span className="font-mono text-[10px] text-ai">[{i + 1}]</span>
                <span className="font-medium">{TYPE_LABEL[s.type]}</span>
                <span className="text-muted-foreground">·</span>
                <span className="font-mono text-[10px] text-muted-foreground">{s.id}</span>
              </span>
            );
            const trigger = s.href ? (
              <Link to={s.href} className="no-underline">{inner}</Link>
            ) : (
              inner
            );
            return (
              <Tooltip key={s.id}>
                <TooltipTrigger asChild>{trigger}</TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <div className="font-medium text-[11px]">{s.label}</div>
                  <div className="text-[10.5px] text-muted-foreground mt-0.5">{s.detail}</div>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>
    </div>
  );
}

function EmptyState({
  onPick,
  variant,
  greeting,
}: {
  onPick: (p: string) => void;
  variant: "dock" | "page";
  greeting: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center px-6 py-8",
        variant === "page" ? "max-w-3xl mx-auto" : "min-h-full justify-center",
      )}
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="relative mb-5"
      >
        <div className="absolute inset-0 gradient-ai blur-2xl opacity-40" />
        <div className="relative size-14 rounded-2xl gradient-ai grid place-items-center shadow-elev">
          <Sparkles className="size-6 text-white" />
        </div>
      </motion.div>

      <div className="text-[11px] uppercase tracking-[0.18em] text-ai/80 font-medium">
        {greeting}
      </div>
      <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
        What would you like to do today?
      </h2>
      <p className="mt-2 text-[13px] text-muted-foreground max-w-md">
        Pick an intent below, type a question, or tap the mic and ask out loud — I have live context across your close, reconciliations, and exceptions.
      </p>

      <div
        className={cn(
          "mt-6 grid gap-2 w-full",
          variant === "page" ? "grid-cols-2 md:grid-cols-3 max-w-2xl" : "grid-cols-1 sm:grid-cols-2 max-w-xl",
        )}
      >
        {TODAY_INTENTS.map((intent, i) => {
          const Icon = INTENT_ICON[intent.icon];
          return (
            <motion.button
              key={intent.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i }}
              onClick={() => onPick(intent.prompt)}
              className="group text-left rounded-xl border border-border bg-surface-2 hover:bg-surface-3 hover:border-ai/40 hover:shadow-elev p-3 transition-all"
            >
              <div className="flex items-start gap-2.5">
                <div className="size-8 shrink-0 rounded-lg bg-ai/10 text-ai grid place-items-center group-hover:bg-ai/15 transition-colors">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-foreground/90 group-hover:text-foreground">
                    {intent.label}
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-muted-foreground line-clamp-2">
                    {intent.description}
                  </div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center gap-1.5 text-[10.5px] text-muted-foreground/70">
        <Mic className="size-3" />
        Tip: tap the mic in the prompt below to speak your command.
      </div>
    </div>
  );
}

type Confidence = "high" | "medium" | "low";
type EvidenceType = CopilotSource["type"]; // "run" | "exception" | "audit"
type Intent = {
  label: string;
  prompt: string;
  confidence: Confidence;
  evidenceCount: number;
  evidenceTypes: EvidenceType[];
};
type IntentSpec = { label: string; prompt: string };

const DEFAULT_INTENTS: IntentSpec[] = [
  { label: "Explain variance", prompt: "Explain the biggest variance in my latest reconciliation run and what likely caused it." },
  { label: "Draft journal entries", prompt: "Draft suggested journal entries to clear the top open exceptions." },
  { label: "Summarize audit changes", prompt: "Summarize the most recent audit events and any policy-relevant changes." },
  { label: "Where should I focus?", prompt: "Given my current close state, what are the top 3 things I should focus on right now?" },
];

const RULES: { match: RegExp; evidenceTypes: EvidenceType[]; intents: IntentSpec[] }[] = [
  {
    match: /\bvariance|discrepan|differen|delta|gap\b/i,
    evidenceTypes: ["run", "exception"],
    intents: [
      { label: "Draft journal entries", prompt: "Draft journal entries that would resolve the variance you just described." },
      { label: "Show supporting evidence", prompt: "List the specific reconciliation rows and audit events supporting that variance explanation." },
      { label: "Quantify the impact", prompt: "Quantify the P&L and balance sheet impact of that variance, with currency totals." },
    ],
  },
  {
    match: /\bexception|unmatched|break|aging|overdue\b/i,
    evidenceTypes: ["exception"],
    intents: [
      { label: "Prioritize by risk", prompt: "Prioritize the open exceptions by financial risk and aging, and tell me which to tackle first." },
      { label: "Suggest assignees", prompt: "Suggest the right assignee for each top exception and a one-line rationale." },
      { label: "Draft journal entries", prompt: "Draft journal entries to clear the top open exceptions you just listed." },
    ],
  },
  {
    match: /\baudit|policy|control|approval|sox\b/i,
    evidenceTypes: ["audit"],
    intents: [
      { label: "Summarize audit changes", prompt: "Summarize the most recent audit events grouped by actor and action." },
      { label: "Flag policy risks", prompt: "Flag any audit events that look policy- or control-relevant and explain why." },
      { label: "Draft a board note", prompt: "Draft a 4-bullet board pack note covering the audit changes you just summarized." },
    ],
  },
  {
    match: /\breconcil|run|match|confidence\b/i,
    evidenceTypes: ["run"],
    intents: [
      { label: "Explain variance", prompt: "Explain the largest variance from the reconciliation run you just referenced." },
      { label: "Why low confidence?", prompt: "Why is the average match confidence at that level, and how can we improve it?" },
      { label: "Compare last 2 runs", prompt: "Compare the last two reconciliation runs and call out what changed." },
    ],
  },
  {
    match: /\bclose|month-?end|quarter-?end|deadline\b/i,
    evidenceTypes: ["run", "exception"],
    intents: [
      { label: "What's blocking close?", prompt: "What is currently blocking close, and what's the fastest path to unblock it?" },
      { label: "Draft status update", prompt: "Draft a concise close status update I can send to the CFO." },
      { label: "Show open items", prompt: "List the top open items I still need to clear before close." },
    ],
  },
  {
    match: /\bexposure|fx|currency|hedge|risk\b/i,
    evidenceTypes: ["run", "exception"],
    intents: [
      { label: "Quantify FX exposure", prompt: "Quantify my current FX exposure by currency and the largest single contributor." },
      { label: "Suggest hedge actions", prompt: "Suggest hedge actions for the top exposures you just identified." },
      { label: "Explain variance", prompt: "Explain how recent FX moves are driving variance in my reconciliations." },
    ],
  },
];

function scoreConfidence(count: number): Confidence {
  if (count >= 2) return "high";
  if (count === 1) return "medium";
  return "low";
}

function suggestNextIntents(
  messages: ReturnType<typeof useChat>["messages"],
  sourcesIndex: Record<string, CopilotSource>,
): Intent[] {
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const text = lastAssistant
    ? lastAssistant.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ")
    : "";

  // Resolve [ref:id] markers in the last assistant turn to known sources, then
  // count how many evidence rows of each type backed that reply.
  const evidenceByType: Record<EvidenceType, number> = { run: 0, exception: 0, audit: 0 };
  if (text) {
    const seen = new Set<string>();
    const re = /\[ref:([a-z0-9-]+)\]/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const id = m[1].toLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      const src = sourcesIndex[id];
      if (src) evidenceByType[src.type] += 1;
    }
  }

  const wrap = (spec: IntentSpec, types: EvidenceType[]): Intent => {
    const count = types.reduce((acc, t) => acc + evidenceByType[t], 0);
    return {
      ...spec,
      confidence: scoreConfidence(count),
      evidenceCount: count,
      evidenceTypes: types,
    };
  };

  if (!text.trim()) {
    // No assistant reply yet — generic defaults, low confidence
    return DEFAULT_INTENTS.slice(0, 3).map((spec) => wrap(spec, []));
  }

  const picked: Intent[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    if (!rule.match.test(text)) continue;
    for (const spec of rule.intents) {
      if (seen.has(spec.label)) continue;
      seen.add(spec.label);
      picked.push(wrap(spec, rule.evidenceTypes));
      if (picked.length >= 3) break;
    }
    if (picked.length >= 3) break;
  }
  for (const spec of DEFAULT_INTENTS) {
    if (picked.length >= 3) break;
    if (seen.has(spec.label)) continue;
    seen.add(spec.label);
    picked.push(wrap(spec, []));
  }

  // Sort so higher-confidence chips appear first
  const rank: Record<Confidence, number> = { high: 0, medium: 1, low: 2 };
  picked.sort((a, b) => rank[a.confidence] - rank[b.confidence]);
  return picked;
}

const TYPE_SHORT: Record<EvidenceType, string> = {
  run: "run",
  exception: "exc",
  audit: "audit",
};

const CONF_STYLE: Record<Confidence, string> = {
  high: "bg-success/15 text-success border-success/30",
  medium: "bg-ai/15 text-ai border-ai/30",
  low: "bg-muted text-muted-foreground border-border",
};

function IntentChips({
  intents,
  onPick,
  className,
}: {
  intents: Intent[];
  onPick: (prompt: string) => void;
  className?: string;
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <div className={cn("flex flex-wrap gap-1.5", className)}>
        {intents.map((intent) => {
          const evidenceLabel = intent.evidenceCount
            ? `${intent.evidenceCount} ${intent.evidenceTypes.map((t) => TYPE_SHORT[t]).join("/")} ref${intent.evidenceCount === 1 ? "" : "s"}`
            : "no direct evidence in last reply";
          return (
            <Tooltip key={intent.label}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onPick(intent.prompt)}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 hover:bg-surface-3 hover:border-ai/40 pl-2.5 pr-1.5 py-1 text-[11.5px] text-foreground/80 hover:text-foreground transition-colors"
                >
                  <Sparkles className="size-3 text-ai/70 group-hover:text-ai transition-colors" />
                  <span>{intent.label}</span>
                  <span
                    className={cn(
                      "ml-1 rounded-full border px-1.5 py-[1px] text-[9.5px] font-medium uppercase tracking-wider",
                      CONF_STYLE[intent.confidence],
                    )}
                  >
                    {intent.confidence}
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <div className="text-[11px] font-medium capitalize">
                  {intent.confidence} confidence
                </div>
                <div className="mt-0.5 text-[10.5px] text-muted-foreground">
                  Based on {evidenceLabel} cited in the last assistant reply.
                </div>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
