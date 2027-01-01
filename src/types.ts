// Shared API and runtime types for the MultiGen admin dashboard.

export interface RuntimeConfig {
  apiBaseUrl: string;
  googleClientId: string;
}

export interface AdminSession {
  id: string;
  email: string;
  created_at: string;
  last_seen_at: string;
  idle_expires_at: string;
  absolute_expires_at: string;
}

export interface OverviewStats {
  users: number;
  total_licenses: number;
  active_licenses: number;
  redeemed_licenses: number;
  devices: number;
  active_admin_sessions: number;
  profiles: number;
  sessions: number;
  unresolved_errors: number;
  flags_enabled: number;
  releases_published: number;
  backups: number;
}

export interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
  last_seen_at: string | null;
  redeemed_licenses: number;
  generated_licenses: number;
  devices: number;
}

export type LicenseType = 'hour' | 'day' | 'weekly' | 'monthly' | 'yearly' | 'lifetime';

export interface LicenseRow {
  key: string;
  type: LicenseType;
  duration_days: number;
  devices_limit: number;
  expiration_date: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  redeemed_by: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
  custom_expiration: boolean;
  admin_note: string | null;
  devices_used: number;
}

export interface EngineRow {
  engine: string;
  display_name: string;
  available: boolean;
  version: string | null;
  notes: string | null;
  updated_at: string;
  updated_by_email: string | null;
}

export interface AppConfigRow {
  key: string;
  value: unknown;
  updated_at: string;
  updated_by_email: string | null;
}

export interface FeatureFlagRow {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  config: unknown;
  created_at: string;
  updated_at: string;
  updated_by_email: string | null;
}

export interface ReleaseRow {
  id: string;
  version: string;
  channel: string;
  notes: string;
  download_url: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
  created_by_email: string | null;
  updated_at: string;
  updated_by_email: string | null;
}

export interface BackupMetaRow {
  id: string;
  label: string;
  sha256: string;
  size_bytes: number;
  metadata: Record<string, unknown>;
  created_at: string;
  created_by_email: string | null;
  restored_at: string | null;
  restored_by_email: string | null;
}

export interface RestoreSummary {
  app_config: number;
  engines: number;
  feature_flags: number;
  releases: number;
  maintenance: boolean;
  licenses_metadata_skipped: number;
}

export interface SystemLogRow {
  id: number;
  level: string;
  source: string;
  message: string;
  context: unknown;
  created_at: string;
}

export interface ErrorReportRow {
  id: string;
  source: string;
  message: string;
  stack: string | null;
  severity: string;
  device_info: unknown;
  resolved: boolean;
  resolved_at: string | null;
  resolved_by_email: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: number;
  actor_email: string | null;
  action: string;
  target: string | null;
  ip: string | null;
  user_agent: string | null;
  detail: unknown;
  created_at: string;
}

export interface MaintenanceRow {
  id: boolean;
  enabled: boolean;
  message: string;
  updated_at: string;
  updated_by_email: string | null;
}

export interface ListResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface SessionResponse {
  session: AdminSession;
  csrfToken: string;
}

export interface AuthCompleteResponse {
  session: AdminSession;
  csrfToken: string;
  user: { email: string };
}

export interface GoogleAuthResponse {
  ticket: string;
  next: 'webauthn_register' | 'webauthn_authenticate';
  expires_at: string;
}

export interface ConfigResponse {
  entries: Record<string, unknown>;
  items: AppConfigRow[];
}

export interface OverviewResponse {
  overview: OverviewStats;
  generated_at: string;
}

export interface EnginesResponse {
  items: EngineRow[];
  total: number;
}

export interface MaintenanceResponse {
  maintenance: MaintenanceRow;
}

export interface DeleteFlagResponse {
  deleted: boolean;
}

export interface CreateLicenseInput {
  type: LicenseType;
  devices_limit: number;
  duration_days?: number;
  custom_expiration?: string;
  notes?: string;
}

export interface EngineUpdate {
  engine: string;
  available?: boolean;
  version?: string | null;
  notes?: string | null;
  display_name?: string;
}

export interface FeatureFlagInput {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  config: unknown;
}

export interface ReleaseInput {
  version: string;
  channel: string;
  notes: string;
  download_url: string | null;
  published: boolean;
}
