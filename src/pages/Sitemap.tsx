import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Home, Sparkles, LogIn, CalendarDays, FileCode2, Bot, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import reconiqLogo from "@/assets/reconiq-logo-full.png";

type Item = {
  title: string;
  desc: string;
  to?: string;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  icon: React.ComponentType<{ className?: string }>;
};

type Group = { heading: string; items: Item[] };

export default function Sitemap() {
  const [demoOpen, setDemoOpen] = useState(false);

  const groups: Group[] = [
    {
      heading: "Marketing",
      items: [
        { title: "Home", desc: "AI-powered financial close intelligence overview.", to: "/", icon: Home },
        { title: "Features", desc: "Reconciliation engine, AI copilot, risk heatmap & more.", to: "/features", icon: Sparkles },
      ],
    },
    {
      heading: "Account",
      items: [
        { title: "Sign in / Sign up", desc: "Access your workspace or create a new organisation.", to: "/auth", icon: LogIn },
        { title: "Book a demo", desc: "Talk to our team and see ReconIQ on your data.", onClick: () => setDemoOpen(true), icon: CalendarDays },
      ],
    },
    {
      heading: "Resources for crawlers & agents",
      items: [
        { title: "XML sitemap", desc: "Machine-readable URL list for search engines.", href: "/sitemap.xml", external: true, icon: FileCode2 },
        { title: "robots.txt", desc: "Crawl rules for indexing bots.", href: "/robots.txt", external: true, icon: ShieldCheck },
        { title: "llms.txt", desc: "Plain-language summary for AI assistants.", href: "/llms.txt", external: true, icon: Bot },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BookDemoModal open={demoOpen} onOpenChange={setDemoOpen} />

      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl flex items-center justify-between px-6 py-3.5">
          <Link to="/" className="flex items-center">
            <img src={reconiqLogo} alt="ReconIQ" className="h-10 w-auto object-contain" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm"><Link to="/">Home</Link></Button>
            <Button asChild size="sm" className="gradient-ai text-white border-0"><Link to="/auth">Sign in</Link></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        <div className="mb-12">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">Sitemap</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">
            Everything on <span className="text-gradient-ai">reconiq.lovable.app</span>
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            A human-readable map of every public page and resource on this site. Looking for the
            machine-readable version? Grab the <a className="underline underline-offset-2 hover:text-foreground" href="/sitemap.xml">XML sitemap</a>.
          </p>
        </div>

        <div className="space-y-12">
          {groups.map((g) => (
            <section key={g.heading}>
              <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-4">{g.heading}</h2>
              <ul className="grid sm:grid-cols-2 gap-3">
                {g.items.map((it) => {
                  const Icon = it.icon;
                  const cardCls = "group flex items-start gap-3 rounded-xl border border-border bg-surface-1 p-4 hover:border-primary/40 hover:shadow-elev transition-all";
                  const inner = (
                    <>
                      <div className="size-9 rounded-lg gradient-ai grid place-items-center text-white shrink-0">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-foreground">{it.title}</span>
                          <ArrowUpRight className="size-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">{it.desc}</p>
                      </div>
                    </>
                  );

                  if (it.to) return <li key={it.title}><Link to={it.to} className={cardCls}>{inner}</Link></li>;
                  if (it.href) return <li key={it.title}><a href={it.href} target={it.external ? "_blank" : undefined} rel={it.external ? "noopener noreferrer" : undefined} className={cardCls}>{inner}</a></li>;
                  return <li key={it.title}><button type="button" onClick={it.onClick} className={`${cardCls} text-left w-full`}>{inner}</button></li>;
                })}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-border/60 py-10 mt-8">
        <div className="mx-auto max-w-7xl px-6 text-sm text-muted-foreground text-center">
          © {new Date().getFullYear()} ReconIQ — Financial Operations Intelligence
        </div>
      </footer>
    </div>
  );
}
