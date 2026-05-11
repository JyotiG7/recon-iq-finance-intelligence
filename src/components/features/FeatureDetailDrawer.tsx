import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, ExternalLink, ImageOff, Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Feature, Status } from "@/pages/Features";

const STATUS_STYLES: Record<Status, string> = {
  live: "bg-success/15 text-success border-success/30",
  beta: "bg-ai/15 text-ai border-ai/30",
  soon: "bg-muted text-muted-foreground border-border",
};
const STATUS_LABEL: Record<Status, string> = {
  live: "Live",
  beta: "Beta",
  soon: "Coming soon",
};

interface Props {
  feature: Feature | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When true, renders premium skeletons in place of screenshots & workflow. */
  loading?: boolean;
}

function Shimmer({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-md bg-surface-2 border border-border/60 ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-accent-ai/15 to-transparent" />
    </div>
  );
}

function ScreenshotSkeleton({ label = "Generating preview" }: { label?: string }) {
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border/70 bg-surface-2">
      <div className="absolute inset-0 bg-[radial-gradient(600px_circle_at_30%_20%,hsl(var(--accent-ai)/0.18),transparent_55%),radial-gradient(500px_circle_at_80%_80%,hsl(var(--accent-ai)/0.12),transparent_60%)]" />
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_infinite] bg-gradient-to-r from-transparent via-foreground/5 to-transparent" />
      <div className="relative h-full w-full p-5 grid grid-rows-[auto_1fr] gap-4">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
          </div>
          <Skeleton className="h-3 w-24 bg-foreground/10" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-full w-full bg-foreground/5" />
          <Skeleton className="h-full w-full bg-foreground/5" />
          <Skeleton className="h-full w-full bg-foreground/5" />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 grid place-items-center pb-4">
        <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          <Loader2 className="size-3 animate-spin text-accent-ai" /> {label}
        </span>
      </div>
    </div>
  );
}

function WorkflowSkeleton() {
  return (
    <ol className="space-y-4">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="size-7 rounded-full border border-border/70 bg-surface-2 grid place-items-center">
              <span className="size-2 rounded-full bg-accent-ai/40 animate-pulse" />
            </div>
            {i < 3 && <div className="w-px flex-1 bg-border/60 mt-1" />}
          </div>
          <div className="pb-2 min-w-0 flex-1 space-y-2">
            <Shimmer className="h-3.5 w-2/5" />
            <Shimmer className="h-3 w-full" />
            <Shimmer className="h-3 w-4/5" />
          </div>
        </li>
      ))}
    </ol>
  );
}

function ScreenshotEmpty() {
  return (
    <div className="aspect-[16/10] w-full rounded-xl border border-dashed border-border/70 bg-surface-2/50 grid place-items-center text-center px-6">
      <div className="space-y-2">
        <ImageOff className="size-6 mx-auto text-muted-foreground" />
        <div className="text-sm font-medium text-foreground">No preview yet</div>
        <div className="text-xs text-muted-foreground max-w-xs">
          Visuals for this feature haven't been captured yet.
        </div>
      </div>
    </div>
  );
}

export function FeatureDetailDrawer({ feature, open, onOpenChange, loading = false }: Props) {
  const navigate = useNavigate();
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [erroredImages, setErroredImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLoadedImages({});
    setErroredImages({});
  }, [feature?.slug]);

  if (!feature) return null;
  const Icon = feature.icon;
  const d = feature.detail;

  const goTo = (path: string) => {
    onOpenChange(false);
    setTimeout(() => navigate(path), 50);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-2xl p-0 bg-background border-l border-border/70 overflow-y-auto"
      >
        {/* Header */}
        <SheetHeader className="space-y-0 px-6 pt-6 pb-5 border-b border-border/60">
          <div className="flex items-start gap-4">
            <div className="size-12 rounded-xl bg-accent-ai/10 grid place-items-center text-accent-ai shrink-0">
              <Icon className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <SheetTitle className="font-display text-xl">{feature.title}</SheetTitle>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border ${STATUS_STYLES[feature.status]}`}
                >
                  {STATUS_LABEL[feature.status]}
                </span>
              </div>
              <SheetDescription className="text-sm text-muted-foreground leading-relaxed">
                {d.tagline}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="px-6 py-6 space-y-8">
          {/* Carousel / Screenshot states */}
          {loading ? (
            <ScreenshotSkeleton />
          ) : d.screenshots.length === 0 ? (
            <ScreenshotEmpty />
          ) : (
            <Carousel className="w-full">
              <CarouselContent>
                {d.screenshots.map((s, i) => {
                  const key = `${feature.slug}-${i}`;
                  const isLoaded = loadedImages[key];
                  const isErrored = erroredImages[key];
                  return (
                    <CarouselItem key={key}>
                      <div className="relative rounded-xl overflow-hidden border border-border/70 bg-surface-2">
                        {/* Skeleton overlay until the image fires onLoad */}
                        {!isLoaded && !isErrored && (
                          <div className="absolute inset-0 z-10">
                            <ScreenshotSkeleton label="Loading preview" />
                          </div>
                        )}
                        {isErrored ? (
                          <ScreenshotEmpty />
                        ) : (
                          <img
                            src={s.src}
                            alt={s.caption}
                            width={1280}
                            height={800}
                            loading="lazy"
                            onLoad={() => setLoadedImages((m) => ({ ...m, [key]: true }))}
                            onError={() => setErroredImages((m) => ({ ...m, [key]: true }))}
                            className={`w-full h-auto block transition-opacity duration-300 ${isLoaded ? "opacity-100" : "opacity-0"}`}
                          />
                        )}
                        {feature.status === "soon" && isLoaded && (
                          <div className="absolute inset-0 grid place-items-center bg-background/40 backdrop-blur-[1px]">
                            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-foreground/90 px-3 py-1.5 rounded-md border border-border/70 bg-background/80">
                              Preview · Coming soon
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">{s.caption}</div>
                    </CarouselItem>
                  );
                })}
              </CarouselContent>
              {d.screenshots.length > 1 && (
                <>
                  <CarouselPrevious className="left-2" />
                  <CarouselNext className="right-2" />
                </>
              )}
            </Carousel>
          )}

          {/* Highlights */}
          {!loading && feature.highlights && feature.highlights.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {feature.highlights.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface-2/60 px-2.5 py-1 text-[11px] text-muted-foreground"
                >
                  <CheckCircle2 className="size-3 text-accent-ai" /> {h}
                </span>
              ))}
            </div>
          )}

          {/* Workflow */}
          <section>
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4 inline-flex items-center gap-2">
              Workflow
              {loading && <Loader2 className="size-3 animate-spin" />}
            </div>
            {loading ? (
              <WorkflowSkeleton />
            ) : d.workflow.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/70 bg-surface-2/40 px-4 py-6 text-center">
                <div className="text-sm font-medium text-foreground">Workflow coming soon</div>
                <div className="text-xs text-muted-foreground mt-1">We're still mapping the steps for this feature.</div>
              </div>
            ) : (
              <ol className="space-y-4">
                {d.workflow.map((step, i) => (
                  <li key={i} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="size-7 rounded-full border border-accent-ai/40 bg-accent-ai/10 text-accent-ai grid place-items-center text-xs font-semibold">
                        {i + 1}
                      </div>
                      {i < d.workflow.length - 1 && (
                        <div className="w-px flex-1 bg-border/70 mt-1" />
                      )}
                    </div>
                    <div className="pb-2 min-w-0">
                      <div className="font-display font-semibold text-sm">{step.title}</div>
                      <div className="text-sm text-muted-foreground leading-relaxed mt-1">
                        {step.body}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Routes */}
          {d.routes.length > 0 && (
            <section>
              <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-3">
                Routes involved
              </div>
              <div className="space-y-2">
                {d.routes.map((r) => (
                  <button
                    key={r.path}
                    type="button"
                    onClick={() => goTo(r.path)}
                    className="group w-full flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-surface-1 hover:bg-surface-2 hover:border-accent-ai/50 px-3 py-2.5 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <code className="text-xs font-mono text-accent-ai">{r.path}</code>
                      <div className="text-sm text-foreground mt-0.5">{r.label}</div>
                    </div>
                    <ExternalLink className="size-4 text-muted-foreground group-hover:text-accent-ai shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 px-6 py-4 border-t border-border/60 bg-background/95 backdrop-blur flex items-center justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {feature.to && feature.status !== "soon" ? (
            <Button
              onClick={() => goTo(feature.to!)}
              className="gradient-ai text-white border-0 hover:opacity-90 gap-2"
            >
              Open {feature.title} <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button disabled className="gap-2">
              Coming soon
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
