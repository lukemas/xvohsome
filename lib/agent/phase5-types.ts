export type ScheduledTask = {
  id: string;
  workflowKey: string;
  cronExpression: string;
  runAt: string | null;
  enabled: boolean;
  lastRunExecutionId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type MarketingReport = {
  id: string;
  reportType: "daily" | "weekly" | "custom";
  title: string;
  periodStart: string | null;
  periodEnd: string | null;
  summary: string;
  metrics: Record<string, unknown>;
  sourceExecutionId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DailyReportMetrics = {
  releases: number;
  activeCampaigns: number;
  pendingApprovals: number;
  contentDrafts: number;
  contentApproved: number;
  playlists: number;
  outreachDrafts: number;
  connectedAccounts: number;
  scheduledPosts: number;
  publications: number;
  analyticsSnapshots: number;
  recentExecutions: number;
  failedExecutions: number;
  queueOpen: number;
};
