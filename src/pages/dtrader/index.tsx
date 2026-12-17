import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { api_base } from '@/external/bot-skeleton';
import { doUntilDone } from '@/external/bot-skeleton/services/tradeEngine/utils/helpers';
import { useApiBase } from '@/hooks/useApiBase';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useStore } from '@/hooks/useStore';
import Chart from '@/pages/chart/chart';
import './dtrader.scss';

type TSymbol = { symbol?: string; underlying_symbol?: string; display_name?: string; exchange_is_open?: number | boolean; is_trading_suspended?: boolean };
type TQuote = { id: string; ask_price: number; payout?: number; spot?: number; longcode?: string; [key: string]: unknown };
type TOpenContract = { contract_id: number; underlying?: string; symbol?: string; status?: string; is_sold?: boolean; is_expired?: boolean; is_valid_to_sell?: number | boolean; buy_price?: number; bid_price?: number; sell_price?: number; profit?: number; payout?: number; current_spot?: number; entry_spot?: number; exit_spot?: number; longcode?: string; [key: string]: unknown };

const CONTRACTS = [
    { value: 'CALL', label: 'Rise' },
    { value: 'PUT', label: 'Fall' },
    { value: 'DIGITMATCH', label: 'Matches' },
    { value: 'DIGITDIFF', label: 'Differs' },
    { value: 'DIGITEVEN', label: 'Even' },
    { value: 'DIGITODD', label: 'Odd' },
    { value: 'DIGITOVER', label: 'Over' },
    { value: 'DIGITUNDER', label: 'Under' },
];

const NEEDS_BARRIER = new Set(['DIGITMATCH', 'DIGITDIFF', 'DIGITOVER', 'DIGITUNDER']);
let requestSequence = 0;

const DTrader = () => {
    const { client, chart_store } = useStore();
    const { connectionStatus, isAuthorized } = useApiBase();
    const [symbols, setSymbols] = useState<TSymbol[]>([]);
    const [symbol, setSymbol] = useState('');
    const [contractType, setContractType] = useState('CALL');
    const [duration, setDuration] = useState(5);
    const [barrier, setBarrier] = useState(5);
    const [stake, setStake] = useState('1');
    const [quote, setQuote] = useState<TQuote | null>(null);
    const [positions, setPositions] = useState<TOpenContract[]>([]);
    const [loadingSymbols, setLoadingSymbols] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const subscriptionIdsRef = useRef<string[]>([]);

    const isConnected = connectionStatus === CONNECTION_STATUS.OPENED && !!api_base.api;
    const isDemoAccount = /^VRTC/i.test(client.loginid || '');
    const needsBarrier = NEEDS_BARRIER.has(contractType);
    const currency = client.currency || 'USD';
    const balance = Number(client.balance || 0);

    useEffect(() => {
        if (symbol) chart_store.onSymbolChange(symbol);
    }, [symbol, chart_store]);

    const sortedSymbols = useMemo(
        () => [...symbols].sort((a, b) => (a.display_name || a.symbol || '').localeCompare(b.display_name || b.symbol || '')),
        [symbols]
    );

    useEffect(() => {
        let cancelled = false;
        const loadSymbols = async () => {
            if (!isConnected) return;
            setLoadingSymbols(true);
            setMessage('');
            try {
                if (!api_base.has_active_symbols || !api_base.active_symbols?.length) {
                    await api_base.getActiveSymbols();
                }
                const available = (api_base.active_symbols || []).filter((item: TSymbol) => {
                    const code = item.underlying_symbol || item.symbol;
                    return !!code && /^(R_|1HZ|JD|BOOM|CRASH|STPRNG|RDBULL|RDBEAR|WLD)/i.test(code) && item.exchange_is_open !== 0 && item.exchange_is_open !== false && !item.is_trading_suspended;
                });
                if (!cancelled) {
                    setSymbols(available);
                    const preferred = available.find((item: TSymbol) => (item.underlying_symbol || item.symbol) === '1HZ100V')
                        || available.find((item: TSymbol) => (item.underlying_symbol || item.symbol) === 'R_100')
                        || available[0];
                    if (preferred) setSymbol(preferred.underlying_symbol || preferred.symbol || '');
                    if (!available.length) setMessage('Deriv returned no currently tradable markets. Refresh the page or check your account connection.');
                }
            } catch (error) {
                if (!cancelled) setMessage(error instanceof Error ? error.message : 'Unable to load Deriv markets.');
            } finally {
                if (!cancelled) setLoadingSymbols(false);
            }
        };
        void loadSymbols();
        return () => { cancelled = true; };
    }, [isConnected]);

    useEffect(() => {
        setPositions([]);
        if (api_base.api) subscriptionIdsRef.current.forEach(id => void api_base.api?.send({ forget: id }));
        subscriptionIdsRef.current = [];
    }, [client.loginid]);

    useEffect(() => {
        if (!isConnected) return;
        const listener = api_base.api?.onMessage().subscribe((response: any) => {
            const data = response?.data;
            if (data?.msg_type !== 'proposal_open_contract') return;
            const update = data.proposal_open_contract as TOpenContract;
            if (!update?.contract_id) return;
            setPositions(current => {
                const index = current.findIndex(item => Number(item.contract_id) === Number(update.contract_id));
                if (index < 0) return current;
                const next = [...current];
                next[index] = update;
                return next;
            });
            if (update.status && update.status !== 'open') {
                // A different contract settling must not discard the user's current quote preview.
                setMessage(update.status === 'won' ? `Contract ${update.contract_id} settled: Won.` : update.status === 'lost' ? `Contract ${update.contract_id} settled: Lost.` : `Contract ${update.contract_id} settled.`);
            }
        });
        return () => listener?.unsubscribe?.();
    }, [isConnected]);

    useEffect(() => {
        return () => {
            if (api_base.api) subscriptionIdsRef.current.forEach(id => void api_base.api?.send({ forget: id }));
            subscriptionIdsRef.current = [];
        };
    }, []);

    // Restore open contracts after navigation or a page refresh. Deriv remains the
    // source of truth; each recovered contract gets its own live subscription.
    useEffect(() => {
        if (!isConnected || !isAuthorized || !client.is_logged_in || !client.loginid) return;
        let cancelled = false;
        const restoredSubscriptionIds: string[] = [];

        const restorePortfolio = async () => {
            try {
                const response: any = await doUntilDone(
                    () => api_base.api?.send({ portfolio: 1, req_id: ++requestSequence }),
                    [],
                    api_base
                );
                if (cancelled || response?.error) return;

                const contracts = Array.isArray(response?.portfolio?.contracts)
                    ? response.portfolio.contracts as TOpenContract[]
                    : [];
                const openContracts = contracts.filter(item => Number(item?.contract_id) > 0);
                if (cancelled) return;

                setPositions(current => {
                    const byId = new Map<number, TOpenContract>();
                    current.forEach(item => byId.set(Number(item.contract_id), item));
                    openContracts.forEach(item => byId.set(Number(item.contract_id), {
                        ...item,
                        status: item.status || 'open',
                    }));
                    return Array.from(byId.values());
                });

                for (const item of openContracts) {
                    if (cancelled) break;
                    try {
                        const openResponse: any = await doUntilDone(
                            () => api_base.api?.send({
                                proposal_open_contract: 1,
                                contract_id: Number(item.contract_id),
                                subscribe: 1,
                                req_id: ++requestSequence,
                            }),
                            [],
                            api_base
                        );
                        if (cancelled) {
                            if (openResponse?.subscription?.id) {
                                void api_base.api?.send({ forget: openResponse.subscription.id });
                            }
                            break;
                        }
                        if (openResponse?.error) continue;
                        const subscriptionId = openResponse?.subscription?.id;
                        if (subscriptionId) {
                            const normalizedId = String(subscriptionId);
                            if (!subscriptionIdsRef.current.includes(normalizedId)) subscriptionIdsRef.current.push(normalizedId);
                            restoredSubscriptionIds.push(normalizedId);
                        }
                        const liveContract = openResponse?.proposal_open_contract as TOpenContract | undefined;
                        if (liveContract?.contract_id) {
                            setPositions(current => [
                                liveContract,
                                ...current.filter(position => Number(position.contract_id) !== Number(liveContract.contract_id)),
                            ]);
                        }
                    } catch {
                        // Keep the portfolio snapshot visible if an individual stream cannot be restored.
                    }
                }
            } catch {
                // Portfolio recovery is best-effort; it must not block manual trading.
            }
        };

        void restorePortfolio();
        return () => {
            cancelled = true;
            if (api_base.api) restoredSubscriptionIds.forEach(id => void api_base.api?.send({ forget: id }));
            subscriptionIdsRef.current = subscriptionIdsRef.current.filter(id => !restoredSubscriptionIds.includes(id));
        };
    }, [isConnected, isAuthorized, client.is_logged_in, client.loginid]);

    const requestQuote = useCallback(async () => {
        if (!isAuthorized || !client.is_logged_in || !api_base.api) {
            setMessage('Connect and authorize your Deriv account before requesting a quote.');
            return;
        }
        if (!isDemoAccount) {
            setMessage('New DTrader purchases are currently restricted to Demo accounts. Real-account trading will require a separate explicit enable-and-confirm step.');
            return;
        }
        const amount = Number(stake);
        if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
            setMessage(`Enter a valid stake greater than zero and no more than your available balance (${balance.toFixed(2)} ${currency}).`);
            return;
        }
        if (!symbol) {
            setMessage('Choose a market first.');
            return;
        }
        if (needsBarrier && (!Number.isInteger(barrier) || barrier < 0 || barrier > 9)) {
            setMessage('Choose a last digit from 0 to 9.');
            return;
        }
        setBusy(true);
        setMessage('');
        setQuote(null);
        try {
            const request: Record<string, unknown> = {
                proposal: 1,
                amount,
                basis: 'stake',
                contract_type: contractType,
                currency,
                duration,
                duration_unit: 't',
                underlying_symbol: symbol,
                req_id: ++requestSequence,
            };
            if (needsBarrier) request.barrier = barrier;
            const response: any = await doUntilDone(() => api_base.api?.send(request), [], api_base);
            if (response?.error) throw new Error(response.error.message || 'Deriv could not price this contract.');
            if (!response?.proposal?.id || !Number.isFinite(Number(response.proposal.ask_price))) {
                throw new Error('Deriv returned an incomplete proposal. No trade was placed.');
            }
            setQuote(response.proposal as TQuote);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to request a contract quote.');
        } finally {
            setBusy(false);
        }
    }, [isAuthorized, client.is_logged_in, isDemoAccount, stake, balance, currency, symbol, needsBarrier, barrier, contractType, duration]);

    const buyContract = useCallback(async () => {
        if (!quote || !api_base.api || !isAuthorized || !client.is_logged_in || !isDemoAccount) return;
        setBusy(true);
        setMessage('');
        try {
            const response: any = await doUntilDone(
                () => api_base.api?.send({ buy: quote.id, price: quote.ask_price, req_id: ++requestSequence }),
                [],
                api_base
            );
            if (response?.error || !response?.buy?.contract_id) {
                throw new Error(response?.error?.message || 'Deriv did not confirm the purchase.');
            }
            const contractId = Number(response.buy.contract_id);
            const newPosition: TOpenContract = { contract_id: contractId, status: 'open', buy_price: Number(response.buy.buy_price), longcode: quote.longcode };
            setPositions(current => [newPosition, ...current.filter(item => Number(item.contract_id) !== contractId)]);
            setQuote(null);
            setMessage('Purchase confirmed by Deriv. Waiting for live contract updates…');
            const openResponse: any = await doUntilDone(
                () => api_base.api?.send({ proposal_open_contract: 1, contract_id: contractId, subscribe: 1, req_id: ++requestSequence }),
                [],
                api_base
            );
            if (openResponse?.error) throw new Error(openResponse.error.message || 'Could not subscribe to the purchased contract.');
            if (openResponse?.subscription?.id) subscriptionIdsRef.current.push(String(openResponse.subscription.id));
            if (openResponse?.proposal_open_contract) {
                const opened = openResponse.proposal_open_contract as TOpenContract;
                setPositions(current => [opened, ...current.filter(item => Number(item.contract_id) !== contractId)]);
            }
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Purchase or contract subscription failed. Check your Deriv portfolio before retrying.');
        } finally {
            setBusy(false);
        }
    }, [quote, isAuthorized, client.is_logged_in, isDemoAccount]);

    const sellContract = useCallback(async (position: TOpenContract) => {
        if (!position?.contract_id || !api_base.api || !position.is_valid_to_sell) return;
        setBusy(true);
        setMessage('');
        try {
            const response: any = await doUntilDone(
                () => api_base.api?.send({ sell: position.contract_id, price: 0, req_id: ++requestSequence }),
                [],
                api_base
            );
            if (response?.error || !response?.sell) throw new Error(response?.error?.message || 'Deriv did not confirm the sale.');
            setMessage('Sell request accepted. Waiting for the final settlement update…');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to sell this contract.');
        } finally {
            setBusy(false);
        }
    }, []);

    const resetTicket = () => {
        setQuote(null);
        setMessage('');
    };

    return (
        <section className='tg-dtrader'>
            <header className='tg-dtrader__header'>
                <div>
                    <div className='tg-dtrader__eyebrow'>TRADEGRIND · MANUAL TRADING</div>
                    <h1>DTrader</h1>
                    <p>Place and manage your own Deriv contracts. Every purchase requires your confirmation.</p>
                </div>
                <div className={`tg-dtrader__connection ${isConnected && isAuthorized ? 'is-online' : ''}`}>
                    <span />{isConnected && isAuthorized ? 'Deriv connected' : isConnected ? 'Authorize account' : 'Connecting to Deriv'}
                </div>
            </header>

            <div className='tg-dtrader__layout'>
                <aside className='tg-dtrader__positions'>
                    <div className='tg-dtrader__section-title'><span>01</span> Positions</div>
                    {positions.length ? (
                        <div className='tg-dtrader__position-list'>
                            {positions.map(position => {
                                const isOpen = position.status === 'open' && !position.is_sold && !position.is_expired;
                                return <article className='tg-dtrader__open' key={position.contract_id}>
                                    <div className='tg-dtrader__position-market'>{position.underlying || position.symbol || symbol || 'Deriv contract'}</div>
                                    <div className='tg-dtrader__quote-row'><span>Contract ID</span><strong>{position.contract_id}</strong></div>
                                    <div className='tg-dtrader__quote-row'><span>Status</span><strong className={position.status === 'won' ? 'is-win' : position.status === 'lost' ? 'is-loss' : ''}>{position.status || 'Open'}</strong></div>
                                    <div className='tg-dtrader__quote-row'><span>Buy price</span><strong>{Number(position.buy_price || 0).toFixed(2)} {currency}</strong></div>
                                    <div className='tg-dtrader__quote-row'><span>Current value</span><strong>{Number(position.bid_price || 0).toFixed(2)} {currency}</strong></div>
                                    {position.profit !== undefined && <div className='tg-dtrader__quote-row'><span>Profit / loss</span><strong className={Number(position.profit) >= 0 ? 'is-win' : 'is-loss'}>{Number(position.profit).toFixed(2)} {currency}</strong></div>}
                                    {position.is_valid_to_sell && isOpen && <button type='button' className='tg-dtrader__secondary tg-dtrader__sell' onClick={() => sellContract(position)} disabled={busy}>Sell position</button>}
                                </article>;
                            })}
                        </div>
                    ) : (
                        <div className='tg-dtrader__empty tg-dtrader__position-empty'>
                            <div className='tg-dtrader__empty-icon'>↗</div>
                            <strong>No open position</strong>
                            <p>Your confirmed manual trades will appear here.</p>
                        </div>
                    )}
                    <p className='tg-dtrader__hint'>Open and recently settled manual trades remain listed during this session.</p>
                </aside>

                <section className='tg-dtrader__chart'>
                    <div className='tg-dtrader__section-title'><span>02</span> Live market chart</div>
                    {isConnected ? <Chart show_digits_stats={false} preserveOtherSubscriptions /> : (
                        <div className='tg-dtrader__empty'><strong>Waiting for Deriv connection</strong><p>The live chart will appear when the platform connection is ready.</p></div>
                    )}
                </section>

                <div className='tg-dtrader__ticket'>
                    <div className='tg-dtrader__section-title'><span>03</span> Trade ticket</div>
                    <label>Market
                        <select value={symbol} onChange={event => { setSymbol(event.target.value); setQuote(null); }} disabled={loadingSymbols || !sortedSymbols.length}>
                            {sortedSymbols.map(item => {
                                const code = item.underlying_symbol || item.symbol || '';
                                return <option key={code} value={code}>{item.display_name || code} ({code})</option>;
                            })}
                        </select>
                    </label>
                    <label>Contract type
                        <select value={contractType} onChange={event => { setContractType(event.target.value); setQuote(null); }}>
                            {CONTRACTS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                        </select>
                    </label>
                    {needsBarrier && <label>Last digit prediction
                        <select value={barrier} onChange={event => { setBarrier(Number(event.target.value)); setQuote(null); }}>
                            {Array.from({ length: 10 }, (_, digit) => <option key={digit} value={digit}>{digit}</option>)}
                        </select>
                    </label>}
                    <div className='tg-dtrader__two'>
                        <label>Duration (ticks)
                            <select value={duration} onChange={event => { setDuration(Number(event.target.value)); setQuote(null); }}>
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 100].map(value => <option key={value} value={value}>{value} ticks</option>)}
                            </select>
                        </label>
                        <label>Stake ({currency})
                            <input type='number' min='0.35' step='any' value={stake} onChange={event => { setStake(event.target.value); setQuote(null); }} />
                        </label>
                    </div>
                    <div className='tg-dtrader__balance'><span>Available balance</span><strong>{balance.toFixed(2)} {currency}</strong></div>
                    <button className='tg-dtrader__primary' type='button' onClick={requestQuote} disabled={busy || loadingSymbols || !isAuthorized || !isDemoAccount}>
                        {busy ? 'Please wait…' : 'Get live quote'}
                    </button>
                    {!isAuthorized && <p className='tg-dtrader__hint'>Log in to your Deriv account to request live prices and trade.</p>}
                    {isAuthorized && !isDemoAccount && <p className='tg-dtrader__hint'>Demo account required for new purchases. Real-account trading stays locked until a separate explicit enable-and-confirm step is implemented.</p>}
                    <div className='tg-dtrader__preview'>
                        <div className='tg-dtrader__section-title'>Trade preview</div>
                        {quote ? (
                            <div className='tg-dtrader__quote'>
                                <div className='tg-dtrader__quote-row'><span>Contract</span><strong>{CONTRACTS.find(item => item.value === contractType)?.label}</strong></div>
                                <div className='tg-dtrader__quote-row'><span>Market</span><strong>{symbol}</strong></div>
                                <div className='tg-dtrader__quote-row'><span>Purchase price</span><strong>{Number(quote.ask_price).toFixed(2)} {currency}</strong></div>
                                <div className='tg-dtrader__quote-row'><span>Potential payout</span><strong>{Number(quote.payout || 0).toFixed(2)} {currency}</strong></div>
                                <div className='tg-dtrader__quote-row'><span>Potential profit</span><strong>{(Number(quote.payout || 0) - Number(quote.ask_price)).toFixed(2)} {currency}</strong></div>
                                {quote.longcode && <p className='tg-dtrader__longcode'>{quote.longcode}</p>}
                                <div className='tg-dtrader__actions'>
                                    <button type='button' className='tg-dtrader__primary' onClick={buyContract} disabled={busy}>Confirm &amp; buy</button>
                                    <button type='button' className='tg-dtrader__secondary' onClick={resetTicket} disabled={busy}>Cancel quote</button>
                                </div>
                                <p className='tg-dtrader__hint'>No purchase occurs until you press Confirm &amp; buy.</p>
                            </div>
                        ) : <p className='tg-dtrader__hint'>Choose a market and contract, then request a live price. Review it before confirming a purchase.</p>}
                    </div>
                    {message && <div className='tg-dtrader__message' role='status'>{message}</div>}
                </div>
            </div>
            <footer className='tg-dtrader__disclaimer'>Manual trading only · Deriv prices and settlement are authoritative · No automatic trades are placed from this screen.</footer>
        </section>
    );
};

export default observer(DTrader);
