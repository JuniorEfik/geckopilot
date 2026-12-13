import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { PolicyConfig } from "@/modules/policies/types";
import type { RiskViolation } from "@/modules/risk/types";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAddress: text("wallet_address").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const wallets = pgTable("wallets", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  publicKey: text("public_key").notNull().unique(),
  network: text("network").default("mainnet-beta").notNull(),
  label: text("label"),
  monitoringEnabled: boolean("monitoring_enabled").default(false).notNull(),
  monitoringIntervalMinutes: integer("monitoring_interval_minutes").default(60).notNull(),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("wallets_owner_idx").on(table.ownerId)]);

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("sessions_user_expiry_idx").on(table.userId, table.expiresAt)]);

export const authChallenges = pgTable("auth_challenges", {
  id: uuid("id").defaultRandom().primaryKey(),
  publicKey: text("public_key").notNull(),
  nonce: text("nonce").notNull().unique(),
  message: text("message").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("auth_challenges_key_idx").on(table.publicKey, table.createdAt)]);

export const treasurySnapshots = pgTable("treasury_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  totalValueUsd: numeric("total_value_usd", { precision: 38, scale: 18 }),
  assetCount: integer("asset_count").notNull(),
  pricedAssetCount: integer("priced_asset_count").notNull(),
  solBalance: numeric("sol_balance", { precision: 38, scale: 18 }).notNull(),
  stablecoinExposure: numeric("stablecoin_exposure", { precision: 12, scale: 6 }),
  dataQualityStatus: text("data_quality_status").notNull(),
  rpcSlot: bigint("rpc_slot", { mode: "bigint" }),
  capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("snapshots_wallet_captured_idx").on(table.walletId, table.capturedAt)]);

export const treasuryAssets = pgTable("treasury_assets", {
  id: uuid("id").defaultRandom().primaryKey(),
  snapshotId: uuid("snapshot_id").references(() => treasurySnapshots.id, { onDelete: "cascade" }).notNull(),
  mintAddress: text("mint_address").notNull(),
  coingeckoId: text("coingecko_id"),
  name: text("name").notNull(),
  symbol: text("symbol").notNull(),
  decimals: integer("decimals").notNull(),
  rawAmount: text("raw_amount").notNull(),
  quantity: numeric("quantity", { precision: 38, scale: 18 }).notNull(),
  priceUsd: numeric("price_usd", { precision: 38, scale: 18 }),
  valueUsd: numeric("value_usd", { precision: 38, scale: 18 }),
  allocationPercentage: numeric("allocation_percentage", { precision: 12, scale: 6 }),
  change24h: numeric("change_24h", { precision: 18, scale: 8 }),
  category: text("category"),
  isStablecoin: boolean("is_stablecoin").default(false).notNull(),
  isNative: boolean("is_native").default(false).notNull(),
  metadataStatus: text("metadata_status").notNull(),
  priceStatus: text("price_status").notNull(),
  priceSourceTimestamp: timestamp("price_source_timestamp", { withTimezone: true })
}, (table) => [index("assets_snapshot_mint_idx").on(table.snapshotId, table.mintAddress)]);

export const riskPolicies = pgTable("risk_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  version: integer("version").notNull(),
  config: jsonb("config").$type<PolicyConfig>().notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [uniqueIndex("policies_wallet_version_unique").on(table.walletId, table.version)]);

export const riskEvents = pgTable("risk_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  snapshotId: uuid("snapshot_id").references(() => treasurySnapshots.id, { onDelete: "cascade" }).notNull(),
  assetMint: text("asset_mint"),
  eventType: text("event_type").notNull(),
  dedupKey: text("dedup_key").notNull(),
  severity: text("severity").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  measurements: jsonb("measurements").$type<RiskViolation>().notNull(),
  status: text("status").default("open").notNull(),
  investigationStatus: text("investigation_status").default("pending").notNull(),
  detectedAt: timestamp("detected_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  recoveredAt: timestamp("recovered_at", { withTimezone: true })
}, (table) => [
  index("events_wallet_status_idx").on(table.walletId, table.status, table.lastSeenAt),
  uniqueIndex("events_open_dedup_unique").on(table.dedupKey).where(sql`status = 'open'`)
]);

export const monitoringRuns = pgTable("monitoring_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  snapshotId: uuid("snapshot_id").references(() => treasurySnapshots.id, { onDelete: "set null" }),
  status: text("status").notNull(),
  trigger: text("trigger").notNull(),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true })
}, (table) => [index("monitoring_runs_wallet_idx").on(table.walletId, table.startedAt)]);

export const investigations = pgTable("investigations", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id").references(() => riskEvents.id, { onDelete: "cascade" }).notNull().unique(),
  status: text("status").notNull(),
  mode: text("mode"),
  summary: text("summary"),
  findings: jsonb("findings").$type<Record<string, unknown>>(),
  confidence: text("confidence"),
  model: text("model"),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true })
});

export const evidenceRecords = pgTable("evidence_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  investigationId: uuid("investigation_id").references(() => investigations.id, { onDelete: "cascade" }).notNull(),
  provider: text("provider").notNull(),
  endpoint: text("endpoint").notNull(),
  assetIdentifier: text("asset_identifier"),
  observedData: jsonb("observed_data").$type<Record<string, unknown> | unknown[]>().notNull(),
  sourceTimestamp: timestamp("source_timestamp", { withTimezone: true }),
  retrievedAt: timestamp("retrieved_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("evidence_investigation_idx").on(table.investigationId)]);

export const investigationToolRuns = pgTable("investigation_tool_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  investigationId: uuid("investigation_id").references(() => investigations.id, { onDelete: "cascade" }).notNull(),
  toolName: text("tool_name").notNull(),
  input: jsonb("input").$type<Record<string, unknown>>().notNull(),
  output: jsonb("output").$type<Record<string, unknown>>(),
  status: text("status").notNull(),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("tool_runs_investigation_idx").on(table.investigationId, table.createdAt)]);

export const actionProposals = pgTable("action_proposals", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  investigationId: uuid("investigation_id").references(() => investigations.id, { onDelete: "set null" }),
  eventId: uuid("event_id").references(() => riskEvents.id, { onDelete: "set null" }),
  actionType: text("action_type").notNull(),
  proposalData: jsonb("proposal_data").$type<Record<string, unknown>>().notNull(),
  approvalStatus: text("approval_status").default("draft").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("proposals_wallet_idx").on(table.walletId, table.createdAt)]);

export const proposalApprovals = pgTable("proposal_approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  proposalId: uuid("proposal_id").references(() => actionProposals.id, { onDelete: "cascade" }).notNull(),
  actorId: uuid("actor_id").references(() => users.id).notNull(),
  status: text("status").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "cascade" }).notNull(),
  eventId: uuid("event_id").references(() => riskEvents.id, { onDelete: "cascade" }),
  investigationId: uuid("investigation_id").references(() => investigations.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
}, (table) => [index("notifications_wallet_idx").on(table.walletId, table.createdAt)]);

export const marketObservations = pgTable("market_observations", {
  id: uuid("id").defaultRandom().primaryKey(),
  provider: text("provider").notNull(),
  endpoint: text("endpoint").notNull(),
  cacheKey: text("cache_key").notNull().unique(),
  assetIdentifier: text("asset_identifier"),
  response: jsonb("response").$type<unknown>().notNull(),
  sourceTimestamp: timestamp("source_timestamp", { withTimezone: true }),
  retrievedAt: timestamp("retrieved_at", { withTimezone: true }).defaultNow().notNull(),
  staleAfter: timestamp("stale_after", { withTimezone: true }).notNull()
}, (table) => [index("observations_stale_idx").on(table.cacheKey, table.staleAfter)]);
