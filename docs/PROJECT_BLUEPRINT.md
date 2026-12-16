# TradersGrind (TG) — Shared Project Blueprint

Last updated: 2026-12-16

This is the canonical shared project handoff for ChatGPT, Claude, and any other coding assistant. Read this before proposing or changing code. Update it whenever architecture, verified status, deployment, or product decisions change.

## 1. Identity and deployment

- Product/brand requested by owner: **TradersGrind (TG)**. The previous working name in source/repository history is **TradeGrind**. Do not perform a broad rename until the owner confirms the exact domain and approves the rename scope.
- GitHub owner/account: `raymondmutungu`
- Repository: `raymondmutungu/TradeGrind-trading-bot-template`
- Main development branch: `master`
- Current production URL: https://tradegrind-upur.onrender.com/
- Render service ID: `srv-dcg5ul2vcj2c73d2s200`
- Hosting provider: Render
- Deriv application/client ID: `34PGcQUI5fngvpZqtExg3`
- Partner attribution link (owner-provided): https://t.deriv.link?t=FG62BPGJ4FXT
- Owner reports API markup/commission set to 3%; treat as owner-reported configuration, not independently verified.
- Do not expose private credentials, OAuth tokens, API keys, account tokens, or customer information in source control, logs, prompts, screenshots, or this document.

## 2. Product purpose and boundaries

TradersGrind is a Deriv-connected platform focused on **binary options and digit contracts**, especially synthetic indices. It is not a forex or stock trading product.

The owner wants a polished, responsive, dark Deriv/TraderKit-style authenticated workspace, with the actual Deriv engines and account data—not fake balances, simulated account identity, or decorative trading controls.

Priority order:
1. Reliable Deriv authorization, connection and authenticated workspace.
2. DBot/Bot Builder imports and bot catalogue reliability.
3. DTrader manual trading.
4. Charts, tutorials and supporting workspace navigation.
5. Analysis tools (scanner/Signal AI/TickPulse/Gold Scanner) based on genuine Deriv market data and agreed source repositories.
6. Brand/domain/SEO/public discoverability and final release hardening.

Do not invent product functionality or replace the owner's specified repository/engine with an unrelated custom approximation. Ask only when a decision is genuinely missing.

## 3. Current architecture and feature map

- Existing codebase is a React/TypeScript Deriv-oriented trading application.
- DBot/Bot Builder is the core bot engine and must preserve DBot XML structure and native block semantics.
- DTrader is the manual trading workspace. It uses the existing authenticated Deriv API connection.
- Charts and Tutorials are separate workspace areas.
- Free Bots catalogue reads bot sources/manifests and filters known incompatible or unsafe-to-publish entries.
- Future scanner/AI analysis modules are analysis tools, not trading engines. The owner explicitly distinguished the Gold Scanner as the Pro AI analysis tool, not an engine.
- SmartTrader is a separate manual/SmartTrader-style engine area in the intended product map.
- Planned workspace functions include Manual Trader (DTrader), Market Scanner, AI/Premium Bots, Free Bots, Bot Builder/Upload Bot, account selector, greeting, responsive navigation and theme toggle.
- Demo/Real availability must follow Deriv account authorization and account eligibility. Never fabricate account types, balances, login IDs or connection success.

## 4. Verified work and known deployment history

### Startup initialization hang fix — merged and deployed

- PR #4: https://github.com/raymondmutungu/TradeGrind-trading-bot-template/pull/4
- Merge commit: `dfc514f994a90ce24c9f6150e40b22ceb50a8a0c`
- Render deployment: `dep-dch5tgk0916s73964of0`, reported live on 2026-12-16.
- Root cause: initialization depended on Deriv WebSocket OPENED; active-symbol polling could continue indefinitely; active-symbol retrieval had no timeout/error release; initialization was duplicated.
- Fix: connection startup timeout, bounded active-symbol wait/retrieval, error handling and cleanup, workspace shell with warning/retry when Deriv does not connect.
- It does not fake a Deriv connection or bypass authorization.
- Production build/CI passed on Node 22 and Node 24; test result reported 311 passed and 1 todo.
- Owner-facing warning copy is being updated separately by PR #5 (see current pending work).

### DTrader manual workspace — merged and deployed

- PR #2: https://github.com/raymondmutungu/TradeGrind-trading-bot-template/pull/2
- Added DTrader workspace with synthetic-market filtering, Rise/Fall and digit contracts, quote/proposal request, explicit Confirm & Buy, contract monitoring and manual sell when Deriv permits.
- Render deployment `dep-dch5k28n74is73b1t8v0` reported live.
- **Not Demo-runtime verified**. No Demo trades were placed as part of development. Do not claim live trade execution is verified.

### Bot catalogue audit filter — merged and deployed

- PR #3: https://github.com/raymondmutungu/TradeGrind-trading-bot-template/pull/3
- Hides known blocked/flagged catalogue entries; does not delete or rewrite the original bot sources.
- Render deployment `dep-dch5iup42hec73c8g6m0` reported live.

### Bot library static audit — findings

- Audit workflow run: `49762840472`.
- 3,903 XML files scanned.
- 186 passed static structural checks.
- 14 structural failures.
- 6 malformed or non-DBot files.
- 80 engine compatibility review files due to unsupported/unregistered block types.
- 3,617 legacy XML files still need actual importer validation.
- 100 entries (80 unsupported block types + 20 malformed/structural) excluded from public catalogue.
- Ten BotX files were confirmed to load into DBot workspace structure intact, but were **not Demo-run**.
- 0 bots were Demo-run in this audit.
- Static checks are not proof of runtime success. Never claim every bot works.
- Some bots use Martingale/Soros-style progression; disclose risk and do not alter strategy without owner approval.
- Public GitHub repositories without an explicit licence do not grant redistribution rights. Obtain licence/permission before offering third-party bots to customers.

### Other merged fixes

- Native DBot XML path optimized to avoid unnecessary BlockConversion for native `is_dbot="true"` XML. This does not guarantee every legacy bot imports.
- Contract win/loss display corrected to prefer Deriv settlement status and distinguish positive profit from zero-profit outcomes. Revisit draw/refund handling if evidence shows incorrect display.

## 5. Bot acceptance criteria — mandatory

For every bot, record results separately for:

1. **XML parse/import:** loads in the actual DBot importer without errors.
2. **Structure:** all mandatory blocks, inputs, shadows, mutation data and connections remain intact.
3. **Demo runtime:** bot starts and runs on a Deriv Demo account; capture meaningful execution evidence without placing trades on Real.
4. **Strategy preservation:** compare original and imported XML/blocks; do not alter entry rules, barriers, martingale/progression, stake logic, timing or exit behaviour unless the owner explicitly approves.
5. **Risk/licensing:** document high-risk progression and redistribution rights.

Use a status per bot: Not checked / Static pass / Import pass / Demo pass / Failed / Blocked by licence. A bot is not “fully working” until all required stages pass. Test in batches and report exact counts and exceptions. Never claim Demo execution from static analysis.

DollarPrinter is the user's reference for the expected DBot loading/running experience. Compare other bots against the actual DollarPrinter source/behaviour when the owner supplies it; do not guess its internals.

## 6. Deriv connection and trading safety

- Deriv is the authoritative source for account identity, balance, authorization and contract settlement.
- Keep OAuth/API tokens secure; never put account tokens in local storage unless existing approved architecture requires it and security review supports it.
- No fake balance, fake connected state, mock account or bypass of Deriv permissions.
- Do not execute trades on the owner's behalf. Use Demo only for agreed verification, and ask before any test that purchases a contract.
- The DTrader UI has an explicit user-confirmed purchase step. Preserve that.
- Real account availability depends on Deriv's authorization and verification rules.

## 7. Analysis tools and reference material

The owner wants analysis tools specifically for binary/digit contracts using live Deriv market data, not forex/stock indicators copied into a different product.

Previously supplied reference:
- OmashelCap repository: https://github.com/iamMashel/OmashelCap
- Blink concept: https://blink.new/p/deriv-market-analytics-cbfhccw2

Potential concepts discussed: EMA, RSI, Bollinger Bands, market structure and supply/demand analysis. Treat these as requirements only where they match the source repo and owner's decisions. The Gold Scanner is the Pro AI analysis tool; it is not a trading engine. Inspect supplied repositories and videos before implementing; do not invent scanner behaviour.

## 8. Visual/product requirements

- Professional, polished dark Deriv/TraderKit-inspired workspace.
- Responsive desktop, tablet and mobile; do not regress mobile layout.
- DBot-style authenticated workspace is the primary experience, not a marketing homepage-first project.
- Workspace areas include Dashboard, Bot Builder, Charts and Tutorials.
- Functions include Manual Trader, Market Scanner, Pro AI/Gold Scanner, Premium AI Bots, Free Bots and upload/build bot.
- Account selector shows only Deriv-authorized Demo/Real accounts.
- Dynamic greeting may use time of day and Deriv login identifier only when safely available.
- Run control belongs in the bot workspace's lower working area, not beside the account selector.
- Keep navigation, brand icon and theme toggle coherent; avoid duplicate function navigation.
- Owner has requested brand name TradersGrind (TG); do not do global search/replace without a rename plan and approved domain.

## 9. Owner-reported integrations and possible AI helpers

Owner reports connections or prior setup involving:
- GitHub
- Render
- Supabase (authorization/use not fully confirmed)
- Figma
- Datadog
- Context/Context7
- Firecrawl
- Zeven (exact product/service identity and role need confirmation)

Use tools only when they add real value. Suggested complementary AI workflow:
- ChatGPT: primary project coordinator, architecture, implementation, integration and deployment verification.
- Claude Code / Claude GitHub App: independent codebase inspection, second-opinion debugging, focused implementation and PR review.
- GitHub Actions: repeatable lint/type/build/test gates.
- Optional independent reviewers (e.g. CodeRabbit or another code-review agent) may be evaluated later; do not install or grant repository write permissions without owner approval.
- Figma: design inspection and UI handoff.
- Context7: current library/framework documentation.
- Firecrawl: repository/documentation research.
- Datadog: runtime monitoring if configured.
- Render: hosting/deployment.
- Supabase: only for application data that genuinely needs it; Deriv remains authority for Deriv account data.

No assistant should assume another AI has inspected code unless its review/output is available in a PR, issue, file or conversation.

## 10. Domain, Google and release goals

The owner wants to rename the public-facing brand/domain to TradersGrind (TG) and make the website discoverable to new users through Google and usable in Chrome.

Before changing domains:
- Ask the owner to confirm the exact domain name including extension (e.g. .com).
- Confirm domain ownership/DNS access and whether to retain the old Render URL as a redirect.
- Add the custom domain to Render and configure DNS/HTTPS.
- Update canonical URL, title/description, Open Graph metadata, sitemap.xml and robots.txt.
- Verify public pages can be indexed while protecting authenticated trading/workspace routes from indexing where appropriate.
- Set up Google Search Console and verify domain ownership; submit sitemap.
- Do not claim Google indexing or search visibility until Search Console/index evidence confirms it.
- Chrome is a browser, not an app store or website publishing service.

## 11. Working agreement for all coding assistants

1. Read this blueprint plus `CLAUDE.md` / `AGENTS.md` before coding.
2. Inspect the actual current branch and code. Do not rely only on this document if code disagrees.
3. State the exact problem, root-cause evidence and files involved.
4. Make the smallest safe change; preserve existing functionality and strategy.
5. Add/update tests and run the relevant checks.
6. Use a feature branch and pull request. Avoid direct production changes to `master`.
7. Check GitHub Actions and Render deployment status before reporting completion.
8. Clearly separate: implemented, CI-passed, merged, deployed, user-tested, Demo-runtime verified.
9. If uncertain or blocked, say so plainly and provide a handoff prompt with context, evidence, attempts and the exact question for another AI.
10. Never fabricate testing, account data, bots, deployments, screenshots, repository findings or external AI reviews.
11. Never use TinyFish/browser automation for owner website acceptance testing; the owner will inspect the deployed site.
12. Keep updates concise and action-oriented. Do not repeatedly ask the owner to restate known requirements.

## 12. Current pending work at last update

- PR #5: https://github.com/raymondmutungu/TradeGrind-trading-bot-template/pull/5
  - Branch: `fix/platform-reconnect-copy`
  - Commit: `c2af6f51181bde938d1705684546306a78200680`
  - Changes startup warning copy from “Deriv is taking longer...” to “Our platform is taking longer...”.
  - Retry action unchanged.
  - CI was in progress at last check; not yet merged/deployed at that point.
- This shared blueprint/agent instruction PR is being prepared on branch `docs/shared-tradersgrind-blueprint`.
- The owner needs to confirm the exact TradersGrind domain including extension.
- The owner should test the deployed startup timeout behaviour with a hard refresh and report what appears.
