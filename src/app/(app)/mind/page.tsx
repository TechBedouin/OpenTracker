import { auth } from "@/lib/auth";
import {
  getCheckIns,
  getFutureSelfLetters,
  getMindOverview,
  getMoodTimeline,
} from "@/lib/queries/mind";
import { MindOverviewClient } from "@/components/mind/mind-overview-client";

export const dynamic = "force-dynamic";

export default async function MindPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const [overview, timeline, recentCheckIns, letters] = await Promise.all([
    getMindOverview(),
    getMoodTimeline(90),
    getCheckIns({ take: 12 }),
    getFutureSelfLetters(5),
  ]);

  return (
    <MindOverviewClient
      data={{
        latestCheckIn: overview.latestCheckIn,
        recentMoods: overview.recentMoods,
        patterns: overview.patterns,
        baseline: overview.baseline,
        drift: overview.drift,
        averageDqs: overview.averageDqs,
        dqsSampleSize: overview.dqsSampleSize,
        asymmetry: overview.asymmetry,
        timeline,
        recentCheckIns,
        letters,
      }}
    />
  );
}
