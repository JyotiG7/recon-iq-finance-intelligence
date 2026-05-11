import { useEffect, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Send, Sparkles, Trash2, User, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCopilot, SUGGESTED_PROMPTS } from "@/lib/stores/copilot";
import { buildOperationalContext } from "@/lib/ai/context";
import { StreamingMarkdown } from "@/components/ai/StreamingMarkdown";
import { SuggestedPrompts } from "@/components/ai/SuggestedPrompts";
import { AiPulse } from "@/components/ai/AiPulse";
import { cn } from "@/lib/utils";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export function CopilotChat({ variant = "dock" }: { variant?: "dock" | "page" }) {
  const persistedMessages = useCopilot((s) => s.messages);
  const setMessages = useCopilot((s) => s.setMessages);
  const clear = useCopilot((s) => s.clear);

  const transport = useRef(
    new DefaultChatTransport({
      api: `${SUPABASE_URL}/functions/v1/chat-copilot`,
      headers: {
        Authorization: `Bearer ${ANON}`,
        apikey: ANON,
      },
      prepareSendMessagesRequest: ({ messages }) => ({
        body: { messages, context: buildOperationalContext() },
      }),
    }),
  );

  const { messages, sendMessage, status, stop } = useChat({
    id: "reconiq-copilot",
    messages: persistedMessages,
    transport: transport.current,
  });

  // Persist on every change
  useEffect(() => {
    setMessages(messages);
  }, [messages, setMessages]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef("");

  // autofocus
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // autoscroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const submit = (text?: string) => {
    const value = (text ?? valueRef.current).trim();
    if (!value || status === "streaming" || status === "submitted") return;
    sendMessage({ text: value });
    if (inputRef.current) inputRef.current.value = "";
    valueRef.current = "";
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const isLoading = status === "submitted" || status === "streaming";
  const empty = messages.length === 0;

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
          <EmptyState onPick={(p) => submit(p)} variant={variant} />
        ) : (
          <div className={cn("px-4 py-4 space-y-5", variant === "page" && "max-w-3xl mx-auto px-6")}>
            {messages.map((m) => (
              <MessageRow key={m.id} message={m} />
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
        {!empty && (
          <SuggestedPrompts
            prompts={SUGGESTED_PROMPTS.slice(0, 3)}
            onPick={(p) => submit(p)}
            className="mb-2"
          />
        )}
        <div className={cn("relative rounded-lg border border-border bg-surface-2 focus-within:border-ai/50 focus-within:ring-2 focus-within:ring-ai/15 transition-all", variant === "page" && "max-w-3xl mx-auto")}>
          <Textarea
            ref={inputRef}
            placeholder="Ask anything about close, exceptions, exposure, or anomalies…"
            className="min-h-[60px] max-h-[180px] resize-none border-0 bg-transparent focus-visible:ring-0 text-[13.5px] pr-14 py-3"
            onChange={(e) => { valueRef.current = e.target.value; }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            disabled={isLoading}
          />
          <div className="absolute right-2 bottom-2">
            {isLoading ? (
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={stop} title="Stop">
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button size="icon" className="h-8 w-8 gradient-ai text-white border-0 hover:opacity-90" onClick={() => submit()} title="Send">
                <Send className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground/70">
          <span>Enter to send · Shift+Enter for newline</span>
          <span className="font-mono">ReconIQ AI · gemini-3-flash</span>
        </div>
      </div>
    </div>
  );
}

function MessageRow({ message }: { message: ReturnType<typeof useChat>["messages"][number] }) {
  const isUser = message.role === "user";
  const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");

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
            <StreamingMarkdown text={text} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function EmptyState({ onPick, variant }: { onPick: (p: string) => void; variant: "dock" | "page" }) {
  return (
    <div className={cn("h-full flex flex-col items-center justify-center text-center px-6 py-8", variant === "page" && "max-w-2xl mx-auto")}>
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
      <h2 className="font-display text-xl font-semibold tracking-tight">
        How can I help with the close?
      </h2>
      <p className="mt-1.5 text-[13px] text-muted-foreground max-w-md">
        Ask about close readiness, exception triage, approval bottlenecks, or operational anomalies. I have live context across your reconciliations.
      </p>
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-xl">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p.label}
            onClick={() => onPick(p.prompt)}
            className="group text-left rounded-lg border border-border bg-surface-2 hover:bg-surface-3 hover:border-ai/40 p-3 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-ai/80 group-hover:text-ai font-medium">
              <Sparkles className="size-3" />
              Suggested
            </div>
            <div className="mt-1 text-[13px] text-foreground/90 group-hover:text-foreground">{p.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
