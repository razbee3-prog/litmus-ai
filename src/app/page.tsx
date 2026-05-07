import { auth } from "@/lib/auth";
import { MarketingScreen } from "@/components/MarketingScreen";
import { DashboardScreen } from "@/components/DashboardScreen";
import { MOCK_RUNS, MOCK_RATE_LIMIT } from "@/lib/mock-runs";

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

  if (session?.user) {
    const displayName =
      session.user.name ?? session.user.email ?? "You";
    return (
      <DashboardScreen
        runs={MOCK_RUNS}
        rateLimit={MOCK_RATE_LIMIT}
        user={{
          name: displayName,
          initials: getInitials(displayName),
        }}
      />
    );
  }

  return <MarketingScreen />;
}
