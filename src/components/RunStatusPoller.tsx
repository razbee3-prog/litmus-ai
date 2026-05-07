"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RunStatus } from "@/lib/types";

interface Props {
  status: RunStatus;
  intervalMs?: number;
}

/**
 * While the run is in any pre-done state, fire router.refresh() on an
 * interval — that re-executes the parent server component with a fresh
 * DB read, picking up the latest status without a hard page reload.
 */
export function RunStatusPoller({ status, intervalMs = 3000 }: Props) {
  const router = useRouter();
  const isTerminal = status === "done" || status === "error";

  useEffect(() => {
    if (isTerminal) return;
    const timer = setInterval(() => {
      router.refresh();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isTerminal, intervalMs, router]);

  return null;
}
