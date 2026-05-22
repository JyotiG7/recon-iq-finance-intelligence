import { useEffect, useState } from "react";
import { Sun, Moon, Sparkles, ArrowRight, Check, AlertTriangle, Zap, Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useTheme } from "@/lib/stores/theme";
import { cn } from "@/lib/utils";

const swatches = [
  { name: "background", token: "bg-background", border: true },
  { name: "card", token: "bg-card", border: true },
  { name: "muted", token: "bg-muted" },
  { name: "primary", token: "bg-primary" },
  { name: "accent", token: "bg-accent" },
  { name: "success", token: "bg-success" },
  { name: "warning", token: "bg-warning" },
  { name: "destructive", token: "bg-destructive" },
];

function Section({ title, eyebrow, children }: { title: string; eyebrow?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        {eyebrow && <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70 font-medium mb-1">{eyebrow}</div>}
        <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function ThemeCard({ mode, children }: { mode: "light" | "dark"; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-border overflow-hidden", mode === "dark" ? "dark" : "")}>
      <div className="bg-background text-foreground">
        <div className="px-4 py-2 border-b border-border flex items-center gap-2 bg-card">
          {mode === "dark" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
          <span className="text-[11px] uppercase tracking-wider font-semibold">{mode}</span>
        </div>
        <div className="p-5 space-y-4">{children}</div>
      </div>
    </div>
  );
}

function PreviewBlock() {
  return (
    <>
      <div className="space-y-1">
        <div className="font-display text-2xl font-bold tracking-tight">Space Grotesk display</div>
        <div className="text-sm text-muted-foreground">Inter body copy — semantic tokens only.</div>
        <div className="font-mono text-xs text-primary">JetBrains Mono · 1,247.83</div>
      </div>

      <div className="rounded-xl p-4 gradient-primary text-primary-foreground shadow-card">
        <div className="text-[10px] uppercase tracking-wider opacity-80">gradient-primary</div>
        <div className="font-display font-semibold">Teal → glow</div>
      </div>

      <div className="rounded-xl p-4 gradient-accent text-accent-foreground shadow-card">
        <div className="text-[10px] uppercase tracking-wider opacity-80">gradient-accent</div>
        <div className="font-display font-semibold">Violet accent</div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm">Primary</Button>
        <Button size="sm" variant="secondary">Secondary</Button>
        <Button size="sm" variant="outline">Outline</Button>
        <Button size="sm" variant="ghost">Ghost</Button>
        <Button size="sm" variant="destructive">Destructive</Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border bg-card p-3 shadow-card">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">shadow-card</div>
          <div className="font-display font-semibold text-sm">Resting</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-elevated">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">shadow-elevated</div>
          <div className="font-display font-semibold text-sm">Hover / modal</div>
        </div>
      </div>

      <Input placeholder="Input field…" className="h-9" />

      <div className="flex flex-wrap gap-1.5">
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-success/10 text-success border border-success/20">Verified</span>
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-warning/10 text-warning border border-warning/20">Pending</span>
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-destructive/10 text-destructive border border-destructive/20">Failed</span>
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">AI</span>
      </div>
    </>
  );
}

export default function ThemePreview() {
  const { theme, toggle } = useTheme();
  const [pulseKey, setPulseKey] = useState(0);

  // Re-trigger fade/slide animations on demand
  const replay = () => setPulseKey((k) => k + 1);

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto space-y-10">
      <PageHeader
        eyebrow="Design system"
        title="Theme preview"
        description="Side-by-side preview of light and dark themes, gradients, surfaces, components, and motion tokens."
        actions={
          <Button size="sm" variant="outline" className="gap-2" onClick={toggle}>
            {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            App is {theme}
          </Button>
        }
      />

      {/* Side-by-side themes */}
      <Section eyebrow="Light vs dark" title="Both themes, identical components">
        <div className="grid md:grid-cols-2 gap-4">
          <ThemeCard mode="light"><PreviewBlock /></ThemeCard>
          <ThemeCard mode="dark"><PreviewBlock /></ThemeCard>
        </div>
      </Section>

      {/* Color tokens */}
      <Section eyebrow="Semantic tokens" title="Color palette">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {swatches.map((s) => (
            <div key={s.name} className="rounded-lg overflow-hidden border border-border bg-card">
              <div className={cn("h-16", s.token, s.border && "border-b border-border")} />
              <div className="px-2.5 py-1.5">
                <div className="text-[11px] font-semibold">{s.name}</div>
                <div className="text-[10px] text-muted-foreground font-mono">{s.token}</div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Gradients */}
      <Section eyebrow="Gradients" title="Brand surfaces">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl p-8 gradient-primary text-primary-foreground shadow-elevated">
            <Sparkles className="size-6 mb-3 opacity-90" />
            <div className="text-[10px] uppercase tracking-[0.18em] opacity-80">.gradient-primary</div>
            <div className="font-display text-2xl font-bold">Teal · 172 66% 40 → 50</div>
            <div className="text-sm opacity-90 mt-1">Primary CTA and hero surfaces.</div>
          </div>
          <div className="rounded-xl p-8 gradient-accent text-accent-foreground shadow-elevated">
            <Zap className="size-6 mb-3 opacity-90" />
            <div className="text-[10px] uppercase tracking-[0.18em] opacity-80">.gradient-accent</div>
            <div className="font-display text-2xl font-bold">Violet · 262 60% 55 → 60</div>
            <div className="text-sm opacity-90 mt-1">AI, accents, and secondary highlights.</div>
          </div>
        </div>
      </Section>

      {/* Buttons */}
      <Section eyebrow="Controls" title="Buttons & inputs">
        <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button variant="destructive">Destructive</Button>
            <Button disabled><Loader2 className="size-3.5 animate-spin mr-2" />Loading</Button>
            <Button className="gap-1.5">Continue <ArrowRight className="size-3.5" /></Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon"><Check className="size-4" /></Button>
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <Input placeholder="Default input" />
            <Input placeholder="Disabled" disabled />
            <Input placeholder="Read-only" readOnly value="Read only value" />
          </div>
        </div>
      </Section>

      {/* Cards */}
      <Section eyebrow="Surfaces" title="Cards & elevation">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <Building2 className="size-5 text-muted-foreground mb-2" />
            <div className="font-display font-semibold">Flat card</div>
            <div className="text-sm text-muted-foreground">No shadow, just border.</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-card">
            <Building2 className="size-5 text-primary mb-2" />
            <div className="font-display font-semibold">shadow-card</div>
            <div className="text-sm text-muted-foreground">Resting elevation.</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-elevated hover:-translate-y-0.5 transition-transform">
            <Building2 className="size-5 text-accent mb-2" />
            <div className="font-display font-semibold">shadow-elevated</div>
            <div className="text-sm text-muted-foreground">Hover or modal lift.</div>
          </div>
        </div>
      </Section>

      {/* Animations */}
      <Section eyebrow="Motion" title="Key animations">
        <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-5">
          <Button size="sm" variant="outline" className="gap-2" onClick={replay}>
            <Sparkles className="size-3.5" />Replay animations
          </Button>
          <div key={pulseKey} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-border bg-background p-4 animate-fade-in">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">animate-fade-in</div>
              <div className="font-display font-semibold mt-1">Fade in</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-4 animate-slide-in-left">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">animate-slide-in-left</div>
              <div className="font-display font-semibold mt-1">Slide in left</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-4 animate-scale-in">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">animate-scale-in</div>
              <div className="font-display font-semibold mt-1">Scale in</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-4 flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary animate-pulse-dot" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">animate-pulse-dot</div>
                <div className="font-display font-semibold">Live indicator</div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border p-4 bg-gradient-to-r from-muted via-card to-muted bg-[length:200%_100%] animate-shimmer">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">animate-shimmer</div>
              <div className="font-display font-semibold">Loading skeleton</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-4 hover:scale-[1.02] hover:shadow-elevated transition-all">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">hover lift</div>
              <div className="font-display font-semibold">Interactive card</div>
            </div>
          </div>
        </div>
      </Section>

      {/* Status row */}
      <Section eyebrow="States" title="Status & feedback">
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-success/30 bg-success/10 p-4 flex items-start gap-3">
            <Check className="size-4 text-success mt-0.5" />
            <div><div className="font-display font-semibold text-success">Success</div><div className="text-sm text-muted-foreground">Reconciliation complete.</div></div>
          </div>
          <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 flex items-start gap-3">
            <AlertTriangle className="size-4 text-warning mt-0.5" />
            <div><div className="font-display font-semibold text-warning">Warning</div><div className="text-sm text-muted-foreground">12 exceptions need review.</div></div>
          </div>
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-start gap-3">
            <AlertTriangle className="size-4 text-destructive mt-0.5" />
            <div><div className="font-display font-semibold text-destructive">Error</div><div className="text-sm text-muted-foreground">SLA breached on 2 runs.</div></div>
          </div>
        </div>
      </Section>
    </div>
  );
}
