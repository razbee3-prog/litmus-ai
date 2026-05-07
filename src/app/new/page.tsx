import { NewTestForm } from "@/components/NewTestForm";

// proxy.ts already redirects unauthenticated visits to / — no need to
// re-check auth here.
export default function NewTestPage() {
  return <NewTestForm />;
}
