# GeckoPilot

Read-only Solana treasury intelligence and risk monitoring powered by CoinGecko. GeckoPilot discovers SOL/SPL holdings, evaluates deterministic treasury policies, runs scheduled investigations, and prepares informational action proposals.

**No private keys, seed phrases, custodial signing, or unattended transactions.** Wallet signatures authenticate users. Proposal approval records intent; it does not create, sign, simulate, or submit a transaction.

## Features

- Public-address analysis and Phantom/Solflare connection with signed, expiring authentication challenges.
- SOL, SPL Token, and Token-2022 discovery, exact decimal handling, and explicit unidentified assets.
- CoinGecko identities, USD prices, market history, and pool intelligence when the configured plan permits it.
- Persistent snapshots, portfolio allocation, source timestamps, and unavailable/stale-data states.
- Deterministic price, concentration, stablecoin, drawdown, volatility, liquidity, volume, and data-quality rules.
- Versioned policies, event deduplication/recovery, BullMQ monitoring, and automatic investigation jobs.
- Evidence-backed investigations with recorded tool calls. A configured OpenAI-compatible model writes tool-driven reports; without one, reports clearly identify their deterministic fallback mode.
- Informational concentration-reduction proposals, owner-only approval records, and private in-app notifications.
- Treasury, asset, agent, report, policy, proposal, and settings interfaces with CoinGecko attribution.

## Architecture

Next.js 16 App Router and React 19 serve the UI and APIs. Domain modules own calculations and provider integrations. PostgreSQL/Drizzle stores application records. Redis supports caching and BullMQ queues. The separately launched worker owns recurring monitoring and investigation jobs.

CoinGecko is the only market-intelligence provider; Solana RPC is the balance source. The LLM never calculates portfolio values or policy outcomes and cannot access signing or transaction-submission tools. See `ARCHITECTURE.md` for decisions and trust boundaries.

## Screenshots

These captures use real persisted Solana and CoinGecko observations; values change over time.

![GeckoPilot overview](docs/screenshots/overview.png)
![Real treasury dashboard](docs/screenshots/treasury.png)
![Investigation activity](docs/screenshots/agent.png)
![Proposal-only action boundary](docs/screenshots/proposals.png)

## CoinGecko integration

The server-only CoinGecko service uses coin catalog/identity data, simple USD prices with 24-hour changes, market charts, and onchain token pools when the configured plan permits them. It caches and deduplicates requests, uses SDK retries, records source endpoints and timestamps, and explicitly marks stale or unavailable observations. CoinGecko attribution appears in the global footer and alongside market evidence. No other market-data provider or fabricated fallback is substituted.

## Solana integration

Confirmed mainnet RPC `getBalance` and parsed token-account queries discover native SOL, SPL Token, and Token-2022 holdings. Raw integer amounts are aggregated by mint and converted with exact decimal arithmetic. Wallet authentication uses a one-time, expiring message and Ed25519 signature verification. The application never requests recovery information and contains no transaction executor.

## Local setup

Requirements: Node.js 22+, pnpm 10+, PostgreSQL 17, Redis 8, and network access to Solana/CoinGecko.

1. Run `pnpm install`.
2. Copy `.env.example` to `.env`; replace `SESSION_SECRET` with at least 32 random characters.
3. Start services and migrate:

   ```sh
   docker compose up -d postgres redis
   pnpm db:migrate
   ```

4. Start web and worker processes in separate terminals:

   ```sh
   pnpm dev
   pnpm worker
   ```

5. Open `http://localhost:3000`, enter a Solana address, and select **Analyze treasury**. Public analysis needs no wallet connection or funds.

Keyless CoinGecko price/history endpoints work by default. Pools require a verified Demo/Pro key and entitlement. Set `COINGECKO_PLAN` and `COINGECKO_API_KEY` only on the server. Missing data remains unavailable, never zero. Never expose secrets through `NEXT_PUBLIC_*` variables.

## AI investigations

Enable model-generated, tool-backed reports with all three settings:

```dotenv
AI_BASE_URL=https://your-openai-compatible-provider/v1
AI_API_KEY=your-server-only-key
AI_MODEL=your-model-name
AI_STRUCTURED_OUTPUTS=false
AI_MAX_STEPS=6
```

External text is untrusted evidence. Tools are read-only and reports are schema-constrained. Without credentials, the deterministic evidence brief does not claim to be AI-generated. For providers with verified JSON Schema support, set `AI_STRUCTURED_OUTPUTS=true`. Other providers can leave it false; GeckoPilot still validates output and makes one bounded schema-repair attempt before using the labelled fallback.

## Monitoring and authorization

1. Connect a wallet and select **Sign in**. The message cannot transfer funds.
2. Analyze that wallet and configure **Risk policies**.
3. In **Settings**, enable monitoring and choose an interval from 15 minutes to 24 hours.
4. For local/container deployments, keep `pnpm worker` running. It restores enabled schedules on startup. Netlify uses its included scheduled and background functions instead.

Public visitors see public balances and default-policy analysis. Custom policies/events, monitoring controls, notifications, and proposal decisions require the matching wallet session.

Every run captures all balances/current prices. Historical/pool evaluation covers the 25 highest-value identified assets per cycle to bound provider usage. Caching, deduplication, SDK retries, stale fallbacks, and job retries reduce load; production quotas must match deployment size.

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Browser tests use live Solana, CoinGecko, and database integrations, not offline fixtures. For a direct smoke test, run `pnpm tsx scripts/live-smoke.ts <solana-address>`. This creates real database records and prints discovery, valuation, persistence, and triggered rules without secrets.

## Production

### Netlify

The included `netlify.toml` enables Netlify's Next.js runtime. Route handlers and server components read environment variables in serverless functions; no secret uses the `NEXT_PUBLIC_*` prefix.

Set `APP_URL` to the site's HTTPS origin and configure the variables from `.env.example` in Netlify. Set `MONITORING_SECRET` to at least 32 random characters so the scheduled function can securely invoke the background function. Database, monitoring, session, CoinGecko, Solana RPC, and AI credentials belong only in Netlify's environment settings; enable write-only secrets if your plan supports them. Never commit `.env` files or expose these values through `NEXT_PUBLIC_*` variables.

The Netlify deployment serves the web application and API routes. Set `DATABASE_URL` to an externally reachable PostgreSQL database; Netlify cannot use a localhost database. An empty `REDIS_URL` selects the application's in-memory cache fallback. Scheduled monitoring runs entirely on Netlify: a scheduled function checks every 15 minutes for due wallets and securely launches a background function with a 15-minute execution window. Wallet-specific intervals are read from PostgreSQL, which also prevents duplicate runs. Neither Redis nor a separate worker is required on Netlify. Schedules run automatically only for published production deploys.

### Containers

```sh
docker build -t geckopilot .
docker run --rm --env-file .env.production geckopilot pnpm db:migrate
docker run -d --name geckopilot-web --env-file .env.production -p 3000:3000 geckopilot
docker run -d --name geckopilot-worker --env-file .env.production geckopilot pnpm worker
```

Use externally reachable production database/Redis URLs, TLS, a trusted proxy, and restricted service networks. `APP_URL` must be the public HTTPS origin used in sign-in messages. Rate limiting uses Redis when `REDIS_URL` is configured and a bounded per-process fallback otherwise. Set `TRUSTED_PROXY_DEPTH` only when requests pass through a known number of trusted proxies; Netlify's verified client-IP header is used automatically.

Before Internet-facing launch, add centralized redacted logs, backups, load/failure tests, and an operational security review.
