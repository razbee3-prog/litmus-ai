import { Plus } from "lucide-react";
import { ButtonLink } from "./Button";

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        Start your first Litmus test
      </h2>
      <p className="mt-3 max-w-md text-sm text-muted">
        Test a concept or design against synthetic personas grounded in real
        Reddit and X posts.
      </p>
      <ButtonLink href="/new" variant="primary" className="mt-8">
        <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
        New test
      </ButtonLink>
    </div>
  );
}
