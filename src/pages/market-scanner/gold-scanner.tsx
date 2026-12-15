import { useEffect, useRef, useState } from 'react';
import Text from '@/components/shared_ui/text';
import { api_base } from '@/external/bot-skeleton';
import { useApiBase } from '@/hooks/useApiBase';

declare global {
    interface Window {
        TickHub?: { start: () => void };
        TradeClient?: {
            account: (force?: boolean) => Promise<any>;
            warm: () => void;
            place: (body: any) => Promise<any>;
            classify: (result: any) => any;
        };
    }
}

const ENGINE_ROOT = '/tradegrind-engines/';
const loadScript = (src: string) =>
    new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[data-tradegrind-engine="${src}"]`);
        if (existing?.dataset.loaded === 'true') return resolve();
        if (existing) {
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error(`Unable to load ${src}`)), { once: true });
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.async = false;
        script.dataset.tradegrindEngine = src;
        script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
        script.onerror = () => reject(new Error(`Unable to load ${src}`));
        document.body.appendChild(script);
    });

const installTradeClient = () => {
    let serial = Promise.resolve();
    const send = async (request: Record<string, unknown>): Promise<any> => {
        const api = api_base.api;
        if (!api || api.connection.readyState !== 1 || !api_base.is_authorized) {
            throw new Error('Your Deriv connection is not ready. Reconnect your account.');
        }
        // DerivAPIBasic.send returns the matching response promise at runtime.
        // The legacy APIBase TypeScript interface incorrectly declares it as void.
        return await (api.send(request) as unknown as Promise<any>);
    };

    const account = async () => {
        const loginid = String((api_base.account_info as any)?.loginid || api_base.account_id || '');
        const isVirtual = /^VRT/i.test(loginid);
        const authorized = !!api_base.is_authorized && !!loginid && !!api_base.api && api_base.api.connection.readyState === 1;
        return {
            connected: authorized && isVirtual,
            active: authorized ? { loginid, isVirtual } : null,
            configured: true,
            demoOnly: true,
        };
    };

    const place = (body: any) => {
        const run = async () => {
            const acc = await account();
            if (!acc.connected) {
                throw new Error(acc.active && !acc.active.isVirtual
                    ? 'Pro AI is restricted to a Deriv Demo account during testing.'
                    : 'Connect a Deriv Demo account first.');
            }
            const loginid = acc.active.loginid;
            const tradeApi = api_base.api;
            const assertSameAccount = () => {
                const currentLoginid = String((api_base.account_info as any)?.loginid || api_base.account_id || '');
                if (!api_base.is_authorized || !tradeApi || api_base.api !== tradeApi || tradeApi.connection.readyState !== 1 || currentLoginid !== loginid) {
                    throw new Error('Your active Deriv account or connection changed. No further purchase was sent; reconnect and check your Deriv statement.');
                }
            };
            const currency = String((api_base.account_info as any)?.currency || 'USD');
            const stake = Number(body.stake);
            const duration = Number(body.duration);
            if (!Number.isFinite(stake) || stake <= 0 || !Number.isInteger(duration) || duration < 1 || duration > 10) {
                throw new Error('Invalid stake or tick duration.');
            }
            if (String((api_base.account_info as any)?.loginid || '') !== loginid) {
                throw new Error('The active Deriv account changed. Start the scanner again.');
            }
            const proposalRequest: Record<string, unknown> = {
                proposal: 1,
                amount: stake,
                basis: 'stake',
                contract_type: body.direction,
                currency,
                duration,
                duration_unit: 't',
                underlying_symbol: body.symbol,
            };
            if (body.barrier !== undefined && body.barrier !== null) proposalRequest.barrier = Number(body.barrier);
            assertSameAccount();
            const proposalResponse = await send(proposalRequest);
            if (proposalResponse?.error) throw new Error(proposalResponse.error.message || 'Deriv proposal failed.');
            const proposal = proposalResponse?.proposal;
            if (!proposal?.id || !Number.isFinite(Number(proposal.ask_price))) {
                throw new Error('Deriv did not return a valid proposal.');
            }

            let contractId: number | string | null = null;
            let purchaseAccepted = false;
            let settled = false;
            let resolveSettlement: ((value: any) => void) | undefined;
            const settlement = new Promise(resolve => { resolveSettlement = resolve; });
            let timeout: ReturnType<typeof setTimeout> | undefined;
            let listener: { unsubscribe: () => void } | undefined;
            const finish = (contract: any) => {
                if (settled) return;
                settled = true;
                if (timeout) clearTimeout(timeout);
                listener?.unsubscribe();
                resolveSettlement?.(contract);
            };
            listener = tradeApi!.onMessage().subscribe((message: any) => {
                const data = message?.data || message;
                const contract = data?.proposal_open_contract;
                if (data?.msg_type === 'proposal_open_contract' && contract?.contract_id === contractId && contract.is_sold) {
                    finish(contract);
                }
            });

            try {
                // Re-check immediately before purchase: the selected account may have changed while the proposal was loading.
                assertSameAccount();
                const buyResponse = await send({ buy: proposal.id, price: proposal.ask_price });
                if (buyResponse?.error) throw new Error(buyResponse.error.message || 'Deriv purchase failed.');
                contractId = buyResponse?.buy?.contract_id;
                if (!contractId) throw new Error('Deriv did not return a contract ID. The purchase response was incomplete; check your Deriv statement before retrying.');
                purchaseAccepted = true;
                timeout = setTimeout(() => finish({ timed_out: true }), 120000);
                assertSameAccount();
                const subscriptionResponse = await send({ proposal_open_contract: 1, contract_id: contractId, subscribe: 1 });
                const initialContract = subscriptionResponse?.proposal_open_contract;
                if (initialContract?.is_sold) finish(initialContract);
                const contract = await settlement;
                if (contract?.timed_out) throw new Error('Trade settlement timed out. Check your Deriv statement before restarting.');
                if (subscriptionResponse?.subscription?.id) {
                    try { await send({ forget: subscriptionResponse.subscription.id }); } catch (_) { /* settlement already received */ }
                }
                const profit = Number(contract.profit) || 0;
                return {
                    ok: true,
                    status: 200,
                    data: {
                        contractId,
                        profit,
                        payout: Number(contract.payout) || 0,
                        isWin: contract.status === 'won' || profit > 0,
                    },
                };
            } catch (error) {
                if (timeout) clearTimeout(timeout);
                listener?.unsubscribe();
                // Never use forget_all on the shared DBot socket: it can cancel DBot's own contract stream.
                // Only forget this scanner's exact subscription if Deriv returned its ID.
                if (purchaseAccepted) {
                    throw new Error(`Contract ${contractId} may already be open, but TradeGrind could not confirm settlement tracking. Check your Deriv statement before restarting. Original error: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
                throw error;
            }
        };
        const pending = serial.then(run, run);
        serial = pending.then(() => undefined, () => undefined);
        return pending.catch(error => ({
            ok: false,
            status: 400,
            data: { error: error instanceof Error ? error.message : 'Deriv trade failed.' },
        }));
    };

    window.TradeClient = {
        account,
        warm: () => undefined,
        place,
        classify: (result: any) => {
            const data = result?.data || {};
            if (!result || result.status === 0) return { kind: 'error', msg: data.error || 'Trade not sent.' };
            if (result.status === 401 || result.status === 403) return { kind: 'stop', msg: data.error || 'Trade blocked.' };
            if (!result.ok) return { kind: 'error', msg: data.error || 'Purchase failed.' };
            const profit = Number(data.profit) || 0;
            return { kind: data.isWin ? 'win' : 'loss', profit, payout: data.payout, id: data.contractId };
        },
    };
};

const GoldScanner = () => {
    const { isAuthorized } = useApiBase();
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState('');
    const engineHost = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let active = true;
        const start = async () => {
            try {
                const cssHref = ENGINE_ROOT + 'bots.css';
                if (!document.querySelector(`link[data-tradegrind-engine-css="${cssHref}"]`)) {
                    const link = document.createElement('link');
                    link.rel = 'stylesheet';
                    link.href = cssHref;
                    link.dataset.tradegrindEngineCss = cssHref;
                    document.head.appendChild(link);
                }
                // Reuse the scanner's shared tick feed; override only its legacy server-backed TradeClient.
                await loadScript(ENGINE_ROOT + 'tick-hub.js');
                // Pro AI needs the shared public feed running; Entry Scanner may not have been opened first.
                window.TickHub?.start();
                installTradeClient();
                await loadScript(ENGINE_ROOT + 'bot-logic.js');
                await loadScript(ENGINE_ROOT + 'float-bot.js');
                // Dock the original engine widget inside this Pro AI panel.
                const dock = () => {
                    const widget = document.getElementById('goldBot') as HTMLElement | null;
                    const host = engineHost.current;
                    if (!widget || !host) return false;
                    host.id = 'tg-pro-ai-engine-host';
                    host.appendChild(widget);
                    widget.style.removeProperty('display');
                    ['position','inset','left','top','right','bottom','width','max-width','max-height','z-index','margin'].forEach((key) => {
                        const values: Record<string, string> = { position: 'relative', inset: 'auto', left: '0', top: '0', right: 'auto', bottom: 'auto', width: '100%', 'max-width': '100%', 'max-height': 'none', 'z-index': '1', margin: '0' };
                        widget.style.setProperty(key, values[key], 'important');
                    });
                    // Recalculate layout after docking so the engine's resize handler uses host-relative placement.
                    window.dispatchEvent(new Event('resize'));
                    return true;
                };
                if (!dock()) {
                    const observer = new MutationObserver(() => { if (dock()) observer.disconnect(); });
                    observer.observe(document.body, { childList: true });
                    window.setTimeout(() => observer.disconnect(), 5000);
                }
                if (active) setLoaded(true);
            } catch (e) {
                if (active) setError(e instanceof Error ? e.message : 'Pro AI could not be loaded.');
            }
        };
        start();
        return () => {
            active = false;
            const widget = document.getElementById('goldBot') as HTMLElement | null;
            if (widget) {
                document.body.appendChild(widget);
                ['position','inset','left','top','right','bottom','width','max-width','max-height','z-index','margin'].forEach(key => widget.style.removeProperty(key));
                widget.style.display = 'none';
            }
        };
    }, []);

    return (
        <section style={{ minHeight: '20rem', padding: '8px 0', width: '100%' }}>
            <Text as='h2' size='xl' weight='bold'>TradeGrind Pro AI</Text>
            <Text as='p' size='s' color='less-prominent'>
                Original Prince Gila floating scanner. Its Differs, Over 0 and Under 9 selection rules,
                tick windows and Once/Twice/Thrice entry conditions are preserved.
            </Text>
            <Text as='p' size='s' color='less-prominent'>
                Automated purchases are Demo-account only while this integration is being validated.
                An accepted contract cannot be cancelled; Stop prevents the next entry while the current contract settles.
            </Text>
            {!isAuthorized && <Text as='p' size='s' color='less-prominent'>Connect your Deriv Demo account to start.</Text>}
            {!loaded && !error && <Text as='p' size='s'>Loading original Pro AI engine…</Text>}
            {error && <Text as='p' color='danger' size='s'>{error}</Text>}
            <div ref={engineHost} style={{ width: '100%', minWidth: 0 }} />
        </section>
    );
};

export default GoldScanner;
