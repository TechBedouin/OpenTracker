import {
  PrismaClient,
  Pair,
  Direction,
  Session,
  Bias,
  Emotion,
  TradeStatus,
  LetterGrade,
  AccountType,
  GoalType,
  Frequency,
  GoalCategory,
  RitualType,
  SetupStatus,
  RuleCategory,
  ChecklistType,
} from "@prisma/client";

const prisma = new PrismaClient();

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

const daysAgo = (n: number): Date => new Date(Date.now() - n * MS_PER_DAY);
const hoursAgo = (n: number): Date => new Date(Date.now() - n * MS_PER_HOUR);
const startOfToday = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

async function main() {
  console.log("Seeding database...");

  const existing = await prisma.user.findUnique({
    where: { email: "demo@edge.app" },
  });

  if (existing) {
    console.log("Demo user already exists, skipping seed.");
    return;
  }

  const user = await prisma.user.create({
    data: {
      email: "demo@edge.app",
      name: "Demo Trader",
      handle: "demo-trader",
      timezone: "America/New_York",
      locale: "en-US",
      currency: "USD",
      featureFlags: {
        onboardingComplete: true,
        betaFeatures: true,
      },
    },
  });

  console.log(`Created user: ${user.id}`);

  const account = await prisma.account.create({
    data: {
      userId: user.id,
      name: "FTMO 100K Challenge",
      type: AccountType.PROP_CHALLENGE,
      status: "ACTIVE",
      startingBalance: 100000,
      currentBalance: 101340.5,
      currentEquity: 101892.25,
      currency: "USD",
      leverage: 100,
      challengeStart: daysAgo(14),
      challengeEnd: new Date(Date.now() + 16 * MS_PER_DAY),
      tags: ["prop-challenge", "ftmo"],
      healthScore: 78,
      lastSyncAt: hoursAgo(1),
      syncStatus: "OK",
      dailyDDLimit: 5.0,
      weeklyDDLimit: 10.0,
      maxDDLimit: 10.0,
    },
  });

  console.log(`Created account: ${account.id}`);

  const setup = await prisma.setup.create({
    data: {
      userId: user.id,
      name: "London BOS Continuation",
      description:
        "Break of structure on the 15m during London open following 4H bullish order block.",
      market: "XAUUSD",
      session: "london",
      htfTimeframe: "4H",
      ltfTimeframe: "15m",
      rrTarget: 2.5,
      status: SetupStatus.ACTIVE,
      currentVersion: 1,
      rules: {
        create: [
          {
            category: RuleCategory.HTF,
            order: 0,
            field: "htf_bias",
            operator: "equals",
            value: "BULLISH",
            humanText: "4H bias must be bullish",
            required: true,
            weight: 3,
          },
          {
            category: RuleCategory.HTF,
            order: 1,
            field: "order_block_present",
            operator: "is_true",
            value: true,
            humanText: "Valid 4H order block identified",
            required: true,
            weight: 3,
          },
          {
            category: RuleCategory.LTF,
            order: 2,
            field: "session",
            operator: "equals",
            value: "LONDON",
            humanText: "Trade during London session",
            required: true,
            weight: 2,
          },
          {
            category: RuleCategory.ENTRY,
            order: 3,
            field: "bos_confirmed",
            operator: "is_true",
            value: true,
            humanText: "15m BOS confirmed with displacement",
            required: true,
            weight: 4,
          },
          {
            category: RuleCategory.SL,
            order: 4,
            field: "sl_below_structure",
            operator: "is_true",
            value: true,
            humanText: "Stop below last 15m swing low",
            required: true,
            weight: 2,
          },
        ],
      },
      checklist: {
        create: [
          {
            order: 0,
            text: "4H bias confirmed bullish",
            type: ChecklistType.YES_NO,
            weight: 3,
            required: true,
            groupLabel: "Context",
          },
          {
            order: 1,
            text: "Order block drawn and respected",
            type: ChecklistType.YES_NO,
            weight: 3,
            required: true,
            groupLabel: "Context",
          },
          {
            order: 2,
            text: "Time is 02:00-05:00 EST (London open)",
            type: ChecklistType.YES_NO,
            weight: 2,
            required: true,
            groupLabel: "Trigger",
          },
          {
            order: 3,
            text: "BOS with displacement candle",
            type: ChecklistType.SCALE_1_5,
            weight: 4,
            required: true,
            groupLabel: "Trigger",
          },
          {
            order: 4,
            text: "Stop is below structure, not arbitrary",
            type: ChecklistType.YES_NO,
            weight: 2,
            required: true,
            groupLabel: "Risk",
          },
        ],
      },
    },
  });

  console.log(`Created setup: ${setup.id}`);

  type TradeInput = {
    pair: Pair;
    direction: Direction;
    entry: number;
    exit: number;
    stopLoss: number;
    takeProfit: number;
    lotSize: number;
    riskPct: number;
    riskAmount: number;
    pnl: number;
    pnlR: number;
    pips: number;
    confidenceEntry: number;
    emotionEntry: Emotion;
    emotionClose: Emotion;
    regretScore: number;
    wouldTakeAgain: boolean;
    tags: string[];
    grade: LetterGrade;
    processGrade: LetterGrade;
    entryTime: Date;
    whyITookThis: string;
    lessonsLearned: string;
  };

  const trades: TradeInput[] = [
    {
      pair: Pair.XAUUSD,
      direction: Direction.LONG,
      entry: 2342.5,
      exit: 2358.2,
      stopLoss: 2336.0,
      takeProfit: 2360.0,
      lotSize: 0.5,
      riskPct: 1.0,
      riskAmount: 325.0,
      pnl: 785.0,
      pnlR: 2.41,
      pips: 157.0,
      confidenceEntry: 8,
      emotionEntry: Emotion.FOCUSED,
      emotionClose: Emotion.EUPHORIC,
      regretScore: 2,
      wouldTakeAgain: true,
      tags: ["A+", "london", "XAUUSD"],
      grade: LetterGrade.A,
      processGrade: LetterGrade.A,
      entryTime: daysAgo(6),
      whyITookThis:
        "Setup: 4H bullish OB tapped | Trigger: 15m BOS with displacement | Confluence: London session, premium zone rejection",
      lessonsLearned:
        "Let winners run to 2.5R. The partial at 1.5R cost me 1R of profit. Process was clean.",
    },
    {
      pair: Pair.EURUSD,
      direction: Direction.SHORT,
      entry: 1.0865,
      exit: 1.0852,
      stopLoss: 1.0885,
      takeProfit: 1.0840,
      lotSize: 1.0,
      riskPct: 0.5,
      riskAmount: 200.0,
      pnl: 130.0,
      pnlR: 0.65,
      pips: 13.0,
      confidenceEntry: 6,
      emotionEntry: Emotion.CALM,
      emotionClose: Emotion.NEUTRAL,
      regretScore: 5,
      wouldTakeAgain: false,
      tags: ["B", "overlap", "EURUSD"],
      grade: LetterGrade.B,
      processGrade: LetterGrade.B,
      entryTime: daysAgo(5),
      whyITookThis:
        "Setup: 1H bearish OB | Trigger: 5m CHoCH | Confluence: NY-London overlap, not full A+",
      lessonsLearned:
        "Took this even though I knew it was a B setup. The 1R held but I should have skipped per my rules.",
    },
    {
      pair: Pair.XAUUSD,
      direction: Direction.SHORT,
      entry: 2365.0,
      exit: 2372.5,
      stopLoss: 2370.0,
      takeProfit: 2355.0,
      lotSize: 0.3,
      riskPct: 0.6,
      riskAmount: 150.0,
      pnl: -225.0,
      pnlR: -1.5,
      pips: -75.0,
      confidenceEntry: 4,
      emotionEntry: Emotion.ANXIOUS,
      emotionClose: Emotion.DISAPPOINTED,
      regretScore: 8,
      wouldTakeAgain: false,
      tags: ["revenge", "skip", "XAUUSD"],
      grade: LetterGrade.D,
      processGrade: LetterGrade.D,
      entryTime: daysAgo(4),
      whyITookThis:
        "Setup: none | Trigger: revenge after EURUSD win didn't follow through | Confluence: none",
      lessonsLearned:
        "Classic revenge. 22 minutes after a loss. Need to enforce 60-min cooldown after any loss. Position size was too big given low confidence.",
    },
    {
      pair: Pair.EURUSD,
      direction: Direction.LONG,
      entry: 1.078,
      exit: 1.0825,
      stopLoss: 1.0765,
      takeProfit: 1.0825,
      lotSize: 1.5,
      riskPct: 0.75,
      riskAmount: 225.0,
      pnl: 675.0,
      pnlR: 3.0,
      pips: 45.0,
      confidenceEntry: 9,
      emotionEntry: Emotion.CONFIDENT,
      emotionClose: Emotion.EUPHORIC,
      regretScore: 1,
      wouldTakeAgain: true,
      tags: ["A+", "ny", "EURUSD"],
      grade: LetterGrade.A_PLUS,
      processGrade: LetterGrade.A_PLUS,
      entryTime: daysAgo(3),
      whyITookThis:
        "Setup: 4H bullish OB at discount | Trigger: 15m BOS with FVG | Confluence: NY open, news clear, slept 7.5h",
      lessonsLearned:
        "Everything aligned. Let it run to full 3R. This is the process working. Replicate.",
    },
    {
      pair: Pair.XAUUSD,
      direction: Direction.LONG,
      entry: 2380.0,
      exit: 2375.5,
      stopLoss: 2374.0,
      takeProfit: 2395.0,
      lotSize: 0.4,
      riskPct: 0.8,
      riskAmount: 240.0,
      pnl: -180.0,
      pnlR: -0.75,
      pips: -45.0,
      confidenceEntry: 5,
      emotionEntry: Emotion.FOMO,
      emotionClose: Emotion.DISAPPOINTED,
      regretScore: 7,
      wouldTakeAgain: false,
      tags: ["fomo", "skip", "XAUUSD"],
      grade: LetterGrade.C,
      processGrade: LetterGrade.C,
      entryTime: daysAgo(1),
      whyITookThis:
        "Setup: FVG present | Trigger: chasing after seeing missed move | Confluence: none, low quality",
      lessonsLearned:
        "FOMO entry. No HTF bias alignment. The 15m setup was clean but I took it at the wrong time. Wait for London.",
    },
  ];

  for (let i = 0; i < trades.length; i++) {
    const t = trades[i]!;
    const useSetup = i === 0 || i === 3;
    await prisma.trade.create({
      data: {
        userId: user.id,
        accountId: account.id,
        setupId: useSetup ? setup.id : null,
        pair: t.pair,
        direction: t.direction,
        session: Session.LONDON,
        status: TradeStatus.CLOSED,
        entry: t.entry,
        stopLoss: t.stopLoss,
        takeProfit: t.takeProfit,
        exit: t.exit,
        lotSize: t.lotSize,
        riskPct: t.riskPct,
        riskAmount: t.riskAmount,
        rrPlanned: 2.5,
        rrActual: t.pnlR,
        pips: t.pips,
        pnl: t.pnl,
        pnlR: t.pnlR,
        htfBias: Bias.BULLISH,
        ltfSetup: ["BOS", "FVG"],
        whyITookThis: t.whyITookThis,
        confidenceEntry: t.confidenceEntry,
        emotionEntry: t.emotionEntry,
        emotionClose: t.emotionClose,
        regretScore: t.regretScore,
        wouldTakeAgain: t.wouldTakeAgain,
        lessonsLearned: t.lessonsLearned,
        tags: t.tags,
        preFlightPassed:
          t.processGrade === LetterGrade.A || t.processGrade === LetterGrade.A_PLUS,
        processGrade: t.processGrade,
        grade: t.grade,
        entryTime: t.entryTime,
        exitTime: new Date(t.entryTime.getTime() + 4 * MS_PER_HOUR),
      },
    });
  }

  console.log(`Created ${trades.length} trades`);

  await prisma.goal.create({
    data: {
      userId: user.id,
      title: "Max 2% risk per trade",
      description: "Never risk more than 2% of account equity on a single trade. Sized for survival.",
      type: GoalType.VALUE,
      target: 2.0,
      unit: "%",
      frequency: Frequency.DAILY,
      category: GoalCategory.ANTI_BAD_HABIT,
      startDate: daysAgo(7),
      color: "#10B981",
      icon: "shield",
    },
  });

  console.log("Created goal");

  await prisma.dailyRitual.create({
    data: {
      userId: user.id,
      accountId: account.id,
      date: startOfToday(),
      ritualType: RitualType.MORNING,
      sleepHours: 7.5,
      marketBias: Bias.BULLISH,
      maxTrades: 2,
      maxRiskPct: 1.5,
      isNoTradeDay: false,
      emotionScore: 7,
      gratitude: "Grateful for the A+ setup yesterday. Process is working.",
      tomorrowFocus: "Wait for 4H OB + 15m BOS. No FOMO.",
      affirmation: "I trade my plan, not my emotions.",
      stepsCompleted: {
        breath: true,
        marketScan: true,
        biasWritten: true,
        riskCallSet: true,
      },
      completedAt: new Date(),
    },
  });

  console.log("Created morning ritual");

  await prisma.riskProfile.create({
    data: {
      userId: user.id,
      defaultRiskPct: 1.0,
      maxRiskPct: 2.0,
      kellyFraction: 0.5,
      useKelly: false,
      cooldownAfterLoss: 60,
      preferredPairs: ["XAUUSD", "EURUSD"],
    },
  });

  console.log("Created risk profile");

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
