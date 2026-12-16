# TradeGrind community DBot source inventory

This is an initial source inventory, not a claim that these bots are profitable or safe.
The listed XML files are community-created artifacts. TradeGrind must preserve the original
XML and creator attribution, inspect the actual blocks and money-management logic, and
test each import on a Deriv Demo account before marking it usable.

## Initial sources

| Bot | Original source | Source review |
|---|---|---|
| Dollarprinter Bot — Original | https://github.com/deriv-bots/Deriv-Bots-XML/blob/main/$DollarprinterbotOrignal$%20(1).xml | File found; complete XML review pending |
| 1 Tick Digit Over 2 | https://github.com/DerivBots/Free-Dbots/blob/main/1%20tick%20DIgit%20Over%202.xml | XML fetched and key contract fields inspected |
| Absolute Deriv Bot | https://github.com/DerivBots/Free-Dbots/blob/main/Absolute%20Deriv%20Bot.xml | XML fetched and key contract fields inspected |
| Digits Analyzer — MG | https://github.com/roman-salvatore/superfree-binary-bot/blob/master/BOT%20-%200003%20-%20Digits%20Analyzer%20-%20MG.xml | XML fetched and key contract fields inspected |
| Premium Digit Pairing | https://github.com/Saliya99/Deriv_Bot/blob/main/Premium%20Digit%20Pairing%20.xml | XML fetched; creator's description and contract fields inspected |

## Integration rules

1. Keep the creator's original XML unchanged. Do not silently rewrite a strategy.
2. Show the original creator and repository next to each bot.
3. Inspect the market, contract type, duration, stake progression, martingale/recovery logic,
   restart behavior, and stop conditions from the actual XML blocks.
4. A source-inspected bot is not a demo-tested bot. Keep those statuses separate.
5. Initially load bots into the existing DBot Blockly workspace; do not translate them into
   Pro AI or another custom execution engine.
6. Require explicit user confirmation before replacing an existing workspace.
7. Demo-test imported bots before enabling any real-account execution.

## Discovery note

Additional public collections include DerivBots/Free-Dbots, deriv-bots/Deriv-Bots-XML,
deriv-bots/Free-Binary-Trading-Bot-XML, and roman-salvatore/superfree-binary-bot.
Only individually inspected files should be added to the visible catalog.

## Static XML review — 2026-12-16

These are source-file checks only. They are not successful workspace-import or Demo-run results.

| Bot | XML format and inspected contract | Structural/source findings | Deriv Demo |
|---|---|---|---|
| Dollarprinter Bot — Original | A matching ORSTAC mirror copy was parsed: synthetic index R_100, digits Over/Under, DIGITOVER. The inventory's original deriv-bots URL currently returns 404, so the mirror is not treated as confirmed identical to the original. | Legacy copy has the expected trade, before-purchase, purchase and after-purchase sections; no duplicate real-block IDs. Exact source confirmation and import test pending. | Not tested |
| 1 Tick Digit Over 2 | Legacy XML; Volatility R_50, 1-tick Digit Over 2, DIGITOVER. | 76 block/shadow nodes; BOM present; no duplicate real-block IDs. Repeated shadow fallback IDs exist and must not be mistaken for duplicate real strategy blocks. | Not tested |
| Absolute Deriv Bot | Legacy XML; Volatility R_25, Rise/Fall CALL/PUT. | 82 block/shadow nodes; no duplicate real-block IDs. Legacy Rise/Fall field requires the existing compatibility mapping. | Not tested |
| Digits Analyzer — MG | Native DBot XML; synthetic index R_100, Matches/Differs, DIGITDIFF. | 261 block/shadow nodes; no duplicate IDs found. Its custom tick-analysis and last-digit block definitions are present in this repository. | Not tested |
| Premium Digit Pairing | Legacy XML; synthetic index R_100, Matches/Differs, DIGITDIFF. | 68 block/shadow nodes; no duplicate real-block IDs. Its custom last-digit-list and timeout block definitions are present. Source includes an unbounded repeat and an 11x loss-stake multiplier; preserve as-is and review carefully on Demo. | Not tested |

The importer must continue to reject unsupported blocks, missing mandatory structure, lost block connections, or disabled mandatory blocks rather than silently changing a bot's strategy. A bot remains unverified until its XML loads, its blocks and connections are checked in the real workspace, and it is explicitly run on a Deriv Demo account.
