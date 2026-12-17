export type WorkflowCategory =
  | "marketing"
  | "social"
  | "playlist"
  | "general"
  | "system";

export type TriggerMode = "manual" | "schedule" | "event";

export type ImplementationStatus = "pending" | "registered" | "configured" | "tested";

export type WorkflowDefinition = {
  workflowKey: string;
  displayName: string;
  category: WorkflowCategory;
  description: string;
  triggerMode: TriggerMode;
  n8nWebhookPath: string;
  requiresApproval: boolean;
  /**
   * When true, authenticated users may trigger this workflow from the app.
   * Still returns unavailable/failed honestly if n8n is missing or the graph is not live.
   */
  manualTriggerEnabled: boolean;
};

/** Canonical catalog. Domain workflows stay pending until their phase ships. */
export const WORKFLOW_CATALOG: WorkflowDefinition[] = [
  {
    workflowKey: "automation_smoke",
    displayName: "Automation smoke test",
    category: "system",
    description:
      "Signed round-trip ping used to verify Next.js ↔ n8n webhooks. Does not publish or call marketing APIs.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/automation-smoke",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "release_campaign_trigger",
    displayName: "Release campaign trigger",
    category: "marketing",
    description: "Starts a marketing campaign pipeline for a release. Creates a campaign shell and asks n8n to continue.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/release-campaign-trigger",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "ai_marketing_strategy",
    displayName: "AI marketing strategy",
    category: "marketing",
    description: "Generates a release marketing strategy via OpenAI inside n8n. Drafts land in Campaigns for approval.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/ai-marketing-strategy",
    requiresApproval: true,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "generate_social_content",
    displayName: "Generate social content",
    category: "marketing",
    description: "Creates platform-adapted captions and concepts from an approved strategy. Drafts land in Content Studio for approval.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/generate-social-content",
    requiresApproval: true,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "schedule_social_publication",
    displayName: "Schedule social publication",
    category: "marketing",
    description: "Queues approved content for scheduled publishing.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/schedule-social-publication",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "daily_marketing_report",
    displayName: "Daily marketing report",
    category: "marketing",
    description: "Assembles a daily marketing summary from available real data.",
    triggerMode: "schedule",
    n8nWebhookPath: "webhook/xvohsome/daily-marketing-report",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "publish_instagram",
    displayName: "Publish Instagram",
    category: "social",
    description: "Publishes approved content through the Instagram Graph API.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/publish-instagram",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "publish_tiktok",
    displayName: "Publish TikTok",
    category: "social",
    description: "Publishes approved content through the TikTok Content Posting API.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/publish-tiktok",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "publish_youtube",
    displayName: "Publish YouTube",
    category: "social",
    description: "Publishes approved content through the YouTube Data API.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/publish-youtube",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "collect_social_analytics",
    displayName: "Collect social analytics",
    category: "social",
    description: "Pulls publication metrics from connected platforms.",
    triggerMode: "schedule",
    n8nWebhookPath: "webhook/xvohsome/collect-social-analytics",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "spotify_playlist_discovery",
    displayName: "Spotify playlist discovery",
    category: "playlist",
    description: "Discovers relevant public Spotify playlists.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/spotify-playlist-discovery",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "playlist_description_extraction",
    displayName: "Playlist description extraction",
    category: "playlist",
    description: "Extracts contact and submission details from playlist descriptions.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/playlist-description-extraction",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "curator_contact_research",
    displayName: "Curator contact research",
    category: "playlist",
    description: "Researches public curator contacts without inventing emails.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/curator-contact-research",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "playlist_match_scoring",
    displayName: "Playlist match scoring",
    category: "playlist",
    description: "Scores playlist fit against a release and artist profile.",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/playlist-match-scoring",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "curator_outreach_preparation",
    displayName: "Curator outreach preparation",
    category: "playlist",
    description: "Drafts outreach messages for approval. Does not auto-send.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/curator-outreach-preparation",
    requiresApproval: true,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "export_playlist_database_xlsx",
    displayName: "Export playlist database (XLSX)",
    category: "playlist",
    description: "Exports playlist and curator research worksheets.",
    triggerMode: "manual",
    n8nWebhookPath: "webhook/xvohsome/export-playlist-database-xlsx",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "scheduled_campaign_execution",
    displayName: "Scheduled campaign execution",
    category: "general",
    description: "Runs enabled campaign schedules mirrored in the app.",
    triggerMode: "schedule",
    n8nWebhookPath: "webhook/xvohsome/scheduled-campaign-execution",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "approval_notifications",
    displayName: "Approval notifications",
    category: "general",
    description: "Notifies the owner about pending approval requests (via n8n channels).",
    triggerMode: "event",
    n8nWebhookPath: "webhook/xvohsome/approval-notifications",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "status_synchronization",
    displayName: "Status synchronization",
    category: "general",
    description: "Reconciles n8n execution status into Supabase via signed callbacks.",
    triggerMode: "schedule",
    n8nWebhookPath: "webhook/xvohsome/status-synchronization",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
  {
    workflowKey: "scheduled_follow_ups",
    displayName: "Scheduled follow-ups",
    category: "general",
    description: "Creates follow-up tasks for outreach that needs another touch.",
    triggerMode: "schedule",
    n8nWebhookPath: "webhook/xvohsome/scheduled-follow-ups",
    requiresApproval: false,
    manualTriggerEnabled: true,
  },
];

export function getWorkflowDefinition(workflowKey: string): WorkflowDefinition | undefined {
  return WORKFLOW_CATALOG.find((item) => item.workflowKey === workflowKey);
}
