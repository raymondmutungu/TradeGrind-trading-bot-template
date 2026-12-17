# Official DTrader integration verification

This checklist is for the isolated official-engine integration branch. It is not a production deployment checklist.

## Automated checks
- [ ] Production build passes.
- [ ] Shared-session adapter Jest tests pass.
- [ ] BinarySocket bridge Jest tests pass.
- [ ] Client-store adapter Jest tests pass.
- [ ] Existing TradeGrind test suite passes.

## Demo-only manual verification
- [ ] DTrader stays disconnected until TradeGrind has an authorized session.
- [ ] Demo login and account switching remain owned by TradeGrind.
- [ ] Market list and chart load using the shared Deriv connection.
- [ ] Proposal/quote updates are received.
- [ ] New purchase succeeds only on an authorized Demo account.
- [ ] Purchase attempts are rejected on Real or unauthorized sessions.
- [ ] Open positions recover after refresh/reconnect.
- [ ] Sell and contract management remain available for existing positions.
- [ ] Settlement values and final profit/loss match Deriv contract data.
- [ ] No second WebSocket connection is created by the embedded trader.

## Safety gates
- Never test with a Real account or real-money purchase.
- Do not merge the integration into master until automated checks and the Demo checklist pass.
- Do not deploy to Render until the integration is reviewed and explicitly approved.
