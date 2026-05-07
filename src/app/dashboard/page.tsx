import { DashboardScreen } from "@/components/DashboardScreen";
import { MOCK_RUNS, MOCK_RATE_LIMIT, MOCK_USER } from "@/lib/mock-runs";

// Public preview of the dashboard. Useful for design iteration before
// auth + Postgres are fully wired. Once / is rendering the real
// dashboard for authenticated users, this route can be removed.
export default function DashboardPreviewPage() {
  return (
    <DashboardScreen
      runs={MOCK_RUNS}
      rateLimit={MOCK_RATE_LIMIT}
      user={MOCK_USER}
    />
  );
}
