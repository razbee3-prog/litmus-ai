import Link from "next/link";
import { Plus } from "lucide-react";
import { ButtonLink } from "./Button";
import type { RateLimit } from "@/lib/types";

interface Props {
  rateLimit: RateLimit;
  user: { initials: string; name: string };
}

export function DashboardHeader({ rateLimit, user }: Props) {
  return (
    <header className="sticky top-0 z-10 w-full border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Link
          href="/dashboard"
          className="font-semibold tracking-tight text-foreground hover:text-foreground"
        >
          Litmus
        </Link>

        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-subtle sm:inline">
            {rateLimit.used} of {rateLimit.limit} daily runs used
          </span>

          <ButtonLink href="/new" variant="primary" size="sm">
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            New test
          </ButtonLink>

          <button
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-[11px] font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
            aria-label={`Account: ${user.name}`}
            type="button"
          >
            {user.initials}
          </button>
        </div>
      </div>
    </header>
  );
}
