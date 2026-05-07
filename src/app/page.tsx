import { auth } from "@/lib/auth";
import { MarketingScreen } from "@/components/MarketingScreen";
import { DashboardScreen } from "@/components/DashboardScreen";
import { getUserRuns, getDailyRateLimit } from "@/lib/runs";

function getInitials(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function Home() {
  const session = await auth();

  if (session?.user?.id) {
    const userId = parseInt(session.user.id, 10);
    const [runs, rateLimit] = await Promise.all([
      getUserRuns(userId),
      getDailyRateLimit(userId),
    ]);

    const displayName = session.user.name ?? session.user.email ?? "You";
    return (
      <DashboardScreen
        runs={runs}
        rateLimit={rateLimit}
        user={{
          name: displayName,
          initials: getInitials(displayName),
        }}
      />
    );
  }

  return <MarketingScreen />;
}
