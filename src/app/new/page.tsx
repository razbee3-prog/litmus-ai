import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getDailyRateLimit } from "@/lib/runs";
import { NewTestForm } from "@/components/NewTestForm";

// Vercel Pro caps at 300s. The pipeline runs via after() after the redirect,
// so this duration covers the background pipeline execution too.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export default async function NewTestPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = parseInt(session.user.id, 10);
  const rateLimit = await getDailyRateLimit(userId);

  return <NewTestForm rateLimit={rateLimit} />;
}
