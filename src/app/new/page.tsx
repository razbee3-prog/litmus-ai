import { NewTestForm } from "@/components/NewTestForm";

// proxy.ts already redirects unauthenticated visits to / — no need to
// re-check auth here.

// Vercel Pro caps at 300s. The pipeline runs via after() after the redirect,
// so this duration covers the background pipeline execution too.
export const maxDuration = 300;

export default function NewTestPage() {
  return <NewTestForm />;
}
