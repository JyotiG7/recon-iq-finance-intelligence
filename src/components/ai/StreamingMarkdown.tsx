import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export function StreamingMarkdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn("text-[13.5px] leading-relaxed [&>*+*]:mt-2.5", className)}>
      <ReactMarkdown
        components={{
          p: ({ node, ...props }) => <p {...props} className="text-foreground/90" />,
          strong: ({ node, ...props }) => <strong {...props} className="font-semibold text-foreground" />,
          ul: ({ node, ...props }) => <ul {...props} className="list-disc pl-5 space-y-1 marker:text-ai/60" />,
          ol: ({ node, ...props }) => <ol {...props} className="list-decimal pl-5 space-y-1 marker:text-ai/60" />,
          li: ({ node, ...props }) => <li {...props} className="text-foreground/85" />,
          code: ({ node, ...props }) => <code {...props} className="font-mono text-[12px] px-1 py-0.5 rounded bg-surface-3 text-ai" />,
          h1: ({ node, ...props }) => <h1 {...props} className="font-display text-base font-semibold" />,
          h2: ({ node, ...props }) => <h2 {...props} className="font-display text-sm font-semibold mt-3" />,
          h3: ({ node, ...props }) => <h3 {...props} className="font-display text-[13px] font-semibold uppercase tracking-wider text-muted-foreground" />,
          a: ({ node, ...props }) => <a {...props} className="text-ai hover:underline" />,
          hr: () => <hr className="border-border" />,
          blockquote: ({ node, ...props }) => <blockquote {...props} className="border-l-2 border-ai/40 pl-3 text-muted-foreground italic" />,
        }}
      >
        {text || ""}
      </ReactMarkdown>
    </div>
  );
}
