import { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { Link } from "react-router-dom";

interface Props {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; to: string };
}

/**
 * Generic empty state used when a screen has no real (non-demo) data to show.
 * Demo Acme content is gated behind useDemoMode(); non-demo users see this instead.
 */
export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="min-h-[60vh] grid place-items-center px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 size-12 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
          {icon ?? <Inbox className="size-6" />}
        </div>
        <h2 className="text-lg font-semibold text-foreground mb-1.5">{title}</h2>
        {description && <p className="text-sm text-muted-foreground leading-6">{description}</p>}
        {action && (
          <Link
            to={action.to}
            className="inline-flex items-center justify-center mt-5 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}
