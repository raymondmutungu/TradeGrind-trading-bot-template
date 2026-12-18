import { Suspense, useEffect, useMemo } from 'react';
import { observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import moment from 'moment';
import { getInitialLanguage, initializeI18n, TranslationProvider } from '@deriv-com/translations';
// @ts-expect-error The pinned official DTrader workspace ships React Router v5 runtime without bundled declarations.
import { MemoryRouter } from '../../../../vendor/dtrader-template/node_modules/react-router-dom';
import OfficialClientStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/client-store';
import OfficialCommonStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/common-store';
import OfficialModulesStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/Modules';
import OfficialUIStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/ui-store';
import OfficialNotificationStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/notification-store';
import OfficialPortfolioStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/portfolio-store';
import OfficialContractReplayStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/contract-replay-store';
import OfficialContractTradeStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/contract-trade-store';
import OfficialTradersHubStore from '../../../../vendor/dtrader-template/packages/core/src/Stores/traders-hub-store';
// DTrader's stores read WS from their vendored @deriv/shared module. The
// host application's @deriv/shared resolves to a different module instance,
// so setting its singleton leaves DTrader's WS undefined.
import { ChartBarrierStore } from '../../../../vendor/dtrader-template/packages/shared/src/utils/helpers/chart-barrier-store';
import { setUrlLanguage } from '../../../../vendor/dtrader-template/packages/shared/src/utils/url/url';
import { setWebsocket, WS as sharedDTraderWS } from '../../../../vendor/dtrader-template/packages/shared/src/services/ws-methods';
// IMPORTANT: initialize the validation registry from the exact shared-package
// module used by the pinned DTrader workspace. Importing this function from the
// host application's @deriv/shared can initialize a second module instance,
// leaving DTrader's own Validator registry undefined (getRuleObject('req')).
import { initFormErrorMessages } from '../../../../vendor/dtrader-template/packages/shared/src/utils/validation/declarative-validation-rules';
import { FORM_ERROR_MESSAGES } from '../../../../vendor/dtrader-template/packages/core/src/Constants/form-error-messages';
// Import AppV2 directly: the package entry point wraps it in a lazy chunk loader
// whose fallback is the persistent DTrader skeleton when the chunk fails to resolve.
import OfficialTrader from '../../../../vendor/dtrader-template/packages/trader/src/AppV2/app';
import { useStore } from '@/hooks/useStore';
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS, connectionStatus$, isAuthorized$, isAuthorizing$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { createOfficialClientStoreAdapter } from './shared-client-store-adapter';
import { createOfficialActiveSymbolsStoreAdapter } from './shared-active-symbols-adapter';
import { createOfficialTraderWebSocket, isTradeGrindSocketReady, setDemoAccountPurchaseGuard } from './shared-session-adapter';
import { resolveTranslationsCdnUrl } from './translations-config';
import './official-trader.scss';

type TOfficialPassthrough = {
    root_store: Record<string, any>;
    WS: Record<string, any>;
};

const authorizationState = observable.box(isAuthorized$.getValue());
isAuthorized$.subscribe(value => authorizationState.set(value));

let cachedClient: object | null = null;
let cachedPassthrough: TOfficialPassthrough | null = null;

/**
 * The official trader is mounted inside TradeGrind's existing account session.
 * The official core stores are created once, but the client store is a live
 * facade over TradeGrind's client store and the official WS surface delegates
 * every request to TradeGrind's current API instance.
 */
const getPassthrough = (tradegrindClient: object): TOfficialPassthrough => {
    if (!cachedPassthrough || cachedClient !== tradegrindClient) {
        const coreStore: Record<string, any> = {};
        const officialClientStore = new OfficialClientStore(coreStore);
        coreStore.client = createOfficialClientStoreAdapter(
            tradegrindClient as any,
            officialClientStore,
            () => authorizationState.get()
        );
        coreStore.common = new OfficialCommonStore(coreStore);
        coreStore.modules = new OfficialModulesStore(coreStore);
        coreStore.ui = new OfficialUIStore(coreStore);
        coreStore.notifications = new OfficialNotificationStore(coreStore);
        coreStore.portfolio = new OfficialPortfolioStore(coreStore);
        coreStore.contract_replay = new OfficialContractReplayStore(coreStore);
        coreStore.contract_trade = new OfficialContractTradeStore(coreStore);
        coreStore.chart_barrier_store = new ChartBarrierStore();
        coreStore.active_symbols = createOfficialActiveSymbolsStoreAdapter(api_base as any);
        coreStore.traders_hub = new OfficialTradersHubStore(coreStore);

        cachedPassthrough = {
            root_store: coreStore,
            WS: createOfficialTraderWebSocket() as unknown as Record<string, any>,
        };
        cachedClient = tradegrindClient;
    }

    return cachedPassthrough;
};

const OfficialDTrader = observer(() => {
    const { client } = useStore();
    // Mount the official trader independently of TradeGrind account authorization.
    // Public market data uses the existing unauthenticated API connection; the
    // shared-session adapter still blocks every purchase unless Demo is authorized.
    const passthrough = useMemo(() => getPassthrough(client), [client]);
    const language = client.preferred_language || getInitialLanguage();

    // DTrader's Validator and its bootstrap must share the same module instance.
    // FORM_ERROR_MESSAGES is an object of message factories in this pinned vendor copy.
    initFormErrorMessages(FORM_ERROR_MESSAGES);
    setWebsocket(passthrough.WS);
    const i18nInstance = useMemo(
        () => initializeI18n({ cdnUrl: resolveTranslationsCdnUrl(process.env.TRANSLATIONS_CDN_URL) }),
        []
    );

    useEffect(() => {
        setUrlLanguage(language);
        passthrough.root_store.common.setPlatform();
    }, [passthrough, language]);

    // SmartCharts gates chart initialization on common.is_socket_opened. The
    // embedded DTrader shell does not own BinarySocket's onOpen callback, so
    // mirror the actual TradeGrind connection state into its common store.
    useEffect(() => {
        const syncSocketState = () => {
            passthrough.root_store.common.setIsSocketOpened(isTradeGrindSocketReady());
        };
        syncSocketState();
        const subscription = connectionStatus$.subscribe(syncSocketState);
        return () => {
            subscription.unsubscribe();
            passthrough.root_store.common.setIsSocketOpened(false);
        };
    }, [passthrough]);

    // Enforce Demo-only new purchases using the live TradeGrind account state.
    // The guard reads current values at click time, including after account switches.
    useEffect(
        () => setDemoAccountPurchaseGuard(() =>
            Boolean(client.is_logged_in && client.is_virtual && authorizationState.get())
        ),
        [client]
    );

    // Temporary preview-only probe: inspect the existing shared Deriv socket and
    // read-only catalogue requests without creating another session or enabling trades.
    useEffect(() => {
        if (window.location.hostname !== 'tradegrind-dtrader-pr41-preview.onrender.com') return;
        const diagnosticWindow = window as any;
        diagnosticWindow.__TG_DTRADER_DIAG__ = {
            state: () => ({
                apiExists: Boolean(api_base.api),
                sharedWsExists: Boolean(sharedDTraderWS),
                sharedWsMatchesPassthrough: sharedDTraderWS === passthrough.WS,
                sharedWsKeys: sharedDTraderWS ? Object.keys(sharedDTraderWS) : [],
                commonSocketOpened: Boolean(passthrough.root_store.common?.is_socket_opened),
                commonWasSocketOpened: Boolean(passthrough.root_store.common?.was_socket_opened),
                commonStoreKeys: Object.keys(passthrough.root_store.common ?? {}),
                readyState: api_base.api?.connection?.readyState,
                socketUrl: api_base.api?.connection?.url,
                connectionStatus: connectionStatus$.getValue(),
                isAuthorizing: isAuthorizing$.getValue(),
                hasActiveSymbols: api_base.has_active_symbols,
                activeSymbolCount: api_base.active_symbols?.length ?? 0,
                activeSymbolsRequestPending: Boolean(api_base.active_symbols_promise),
                transportTrace: diagnosticWindow.__TG_DTRADER_TRANSPORT_TRACE__ ?? [],
            }),
            testTicksSubscription: async () => {
                return new Promise(resolve => {
                    let settled = false;
                    let subscription: { unsubscribe?: () => void } | undefined;
                    const timeout = setTimeout(() => {
                        if (settled) return;
                        settled = true;
                        subscription?.unsubscribe?.();
                        resolve({ ok: false, error: 'Read-only ticks subscription timed out after 8 seconds' });
                    }, 8000);
                    subscription = passthrough.WS.subscribeTicks('1HZ100V', (response: any) => {
                        if (settled) return;
                        settled = true;
                        clearTimeout(timeout);
                        subscription?.unsubscribe?.();
                        resolve({
                            ok: true,
                            responseType: response?.msg_type,
                            quote: response?.tick?.quote,
                            epoch: response?.tick?.epoch,
                        });
                    });
                });
            },
            probe: async () => {
                const api = api_base.api as any;
                if (!api) return { error: 'TradeGrind API instance is not initialized' };
                const request = async (label: string, payload: Record<string, unknown>) => {
                    let timeoutId: ReturnType<typeof setTimeout> | undefined;
                    try {
                        const timeout = new Promise((_, reject) => {
                            timeoutId = setTimeout(() => reject(new Error(label + ' timed out after 8 seconds')), 8000);
                        });
                        const response = await Promise.race([api.send(payload), timeout]);
                        return { ok: true, response };
                    } catch (error) {
                        return { ok: false, error: error instanceof Error ? error.message : String(error) };
                    } finally {
                        if (timeoutId) clearTimeout(timeoutId);
                    }
                };
                const requestStorage = async (label: string, payload: Record<string, unknown>) => {
                    let timeoutId: ReturnType<typeof setTimeout> | undefined;
                    try {
                        if (!api.storage?.send) return { ok: false, error: 'api.storage.send is unavailable' };
                        const timeout = new Promise((_, reject) => {
                            timeoutId = setTimeout(() => reject(new Error(label + ' timed out after 8 seconds')), 8000);
                        });
                        const response = await Promise.race([api.storage.send(payload), timeout]);
                        return { ok: true, response };
                    } catch (error) {
                        return { ok: false, error: error instanceof Error ? error.message : String(error) };
                    } finally {
                        if (timeoutId) clearTimeout(timeoutId);
                    }
                };
                const date = new Date().toISOString().slice(0, 10);
                const chartHistoryRequest = { ticks_history: '1HZ100V', count: 10, end: 'latest', style: 'ticks' };
                const chartHistoryRequest1000 = { ticks_history: '1HZ100V', count: 1000, end: 'latest', style: 'ticks' };
                const requestOfficialWs = async (label: string, action: () => Promise<any>) => {
                    let timeoutId: ReturnType<typeof setTimeout> | undefined;
                    try {
                        const timeout = new Promise((_, reject) => {
                            timeoutId = setTimeout(() => reject(new Error(label + ' timed out after 8 seconds')), 8000);
                        });
                        const response = await Promise.race([action(), timeout]);
                        return { ok: true, response };
                    } catch (error) {
                        return { ok: false, error: error instanceof Error ? error.message : String(error) };
                    } finally {
                        if (timeoutId) clearTimeout(timeoutId);
                    }
                };
                const requestOfficialStorage = async () => {
                    let timeoutId: ReturnType<typeof setTimeout> | undefined;
                    try {
                        const timeout = new Promise((_, reject) => {
                            timeoutId = setTimeout(() => reject(new Error('Official DTrader WS.storage.send timed out after 8 seconds')), 8000);
                        });
                        const response = await Promise.race([passthrough.WS.storage.send(chartHistoryRequest), timeout]);
                        return { ok: true, response };
                    } catch (error) {
                        return { ok: false, error: error instanceof Error ? error.message : String(error) };
                    } finally {
                        if (timeoutId) clearTimeout(timeoutId);
                    }
                };
                const requestOfficialStorage1000 = async () => {
                    let timeoutId: ReturnType<typeof setTimeout> | undefined;
                    try {
                        const timeout = new Promise((_, reject) => {
                            timeoutId = setTimeout(() => reject(new Error('Official DTrader WS.storage.send (1000 ticks) timed out after 30 seconds')), 30000);
                        });
                        const response = await Promise.race([passthrough.WS.storage.send(chartHistoryRequest1000), timeout]);
                        return { ok: true, response };
                    } catch (error) {
                        return { ok: false, error: error instanceof Error ? error.message : String(error) };
                    } finally {
                        if (timeoutId) clearTimeout(timeoutId);
                    }
                };
                const [ping, activeSymbols, contractsFor, tradingTimes, ticksHistory, storageTicksHistory, officialStorageTicksHistory, officialStorageTicksHistory1000, officialWsActiveSymbols, officialWsTradingTimes, sharedWsHistory, sharedWsActiveSymbols, sharedWsTradingTimes] = await Promise.all([
                    request('ping', { ping: 1 }),
                    request('active_symbols', { active_symbols: 'brief' }),
                    request('contracts_for', { contracts_for: '1HZ100V' }),
                    request('trading_times', { trading_times: date }),
                    request('ticks_history', chartHistoryRequest),
                    requestStorage('storage ticks_history', chartHistoryRequest),
                    requestOfficialStorage(),
                    requestOfficialStorage1000(),
                    requestOfficialWs('Official WS.activeSymbols', () => passthrough.WS.activeSymbols('brief')),
                    requestOfficialWs('Official WS.tradingTimes', () => passthrough.WS.tradingTimes(date)),
                    requestOfficialWs('Shared WS.storage.send ticks_history', () => sharedDTraderWS.storage.send({ ...chartHistoryRequest1000 })),
                    requestOfficialWs('Shared WS.activeSymbols', () => sharedDTraderWS.activeSymbols('brief')),
                    requestOfficialWs('Shared WS.tradingTimes', () => sharedDTraderWS.tradingTimes(date)),
                ]);
                const symbolCount = (activeSymbols as any)?.response?.active_symbols?.length ?? 0;
                const contractCount = (contractsFor as any)?.response?.contracts_for?.available?.length ?? 0;
                return {
                    state: diagnosticWindow.__TG_DTRADER_DIAG__.state(),
                    ping,
                    activeSymbols: { ok: (activeSymbols as any).ok, count: symbolCount, error: (activeSymbols as any).error },
                    contractsFor: { ok: (contractsFor as any).ok, count: contractCount, error: (contractsFor as any).error },
                    tradingTimes: { ok: (tradingTimes as any).ok, hasMarkets: Boolean((tradingTimes as any)?.response?.trading_times), error: (tradingTimes as any).error },
                    ticksHistory: {
                        ok: (ticksHistory as any).ok,
                        count: (ticksHistory as any)?.response?.history?.prices?.length ?? 0,
                        error: (ticksHistory as any).error,
                    },
                    storageTicksHistory: {
                        ok: (storageTicksHistory as any).ok,
                        count: (storageTicksHistory as any)?.response?.history?.prices?.length ?? 0,
                        error: (storageTicksHistory as any).error,
                    },
                    officialDTraderStorageTicksHistory: {
                        ok: (officialStorageTicksHistory as any).ok,
                        count: (officialStorageTicksHistory as any)?.response?.history?.prices?.length ?? 0,
                        error: (officialStorageTicksHistory as any).error,
                    },
                    officialDTraderStorageTicksHistory1000: {
                        ok: (officialStorageTicksHistory1000 as any).ok,
                        count: (officialStorageTicksHistory1000 as any)?.response?.history?.prices?.length ?? 0,
                        error: (officialStorageTicksHistory1000 as any).error,
                    },
                    officialWsActiveSymbols: {
                        ok: (officialWsActiveSymbols as any).ok,
                        count: (officialWsActiveSymbols as any)?.response?.active_symbols?.length ?? 0,
                        error: (officialWsActiveSymbols as any).error,
                    },
                    officialWsTradingTimes: {
                        ok: (officialWsTradingTimes as any).ok,
                        hasMarkets: Boolean((officialWsTradingTimes as any)?.response?.trading_times),
                        error: (officialWsTradingTimes as any).error,
                    },
                    sharedWsHistory: {
                        ok: (sharedWsHistory as any).ok,
                        count: (sharedWsHistory as any)?.response?.history?.prices?.length ?? 0,
                        error: (sharedWsHistory as any).error,
                    },
                    sharedWsActiveSymbols: {
                        ok: (sharedWsActiveSymbols as any).ok,
                        count: (sharedWsActiveSymbols as any)?.response?.active_symbols?.length ?? 0,
                        error: (sharedWsActiveSymbols as any).error,
                    },
                    sharedWsTradingTimes: {
                        ok: (sharedWsTradingTimes as any).ok,
                        hasMarkets: Boolean((sharedWsTradingTimes as any)?.response?.trading_times),
                        error: (sharedWsTradingTimes as any).error,
                    },
                };
            },
        };
        return () => {
            delete diagnosticWindow.__TG_DTRADER_DIAG__;
        };
    }, []);

    // Keep the official trader's clock synchronized from the same TradeGrind
    // API session; never start an additional socket for server time.
    useEffect(() => {
        if (!passthrough) return;
        const commonStore = passthrough.root_store.common;
        let active = true;

        const syncServerTime = async () => {
            try {
                const response = await passthrough.WS.time() as any;
                if (active && Number.isFinite(Number(response?.time))) {
                    runInAction(() => commonStore.setServerTime(moment.unix(Number(response.time))));
                }
            } catch {
                // Keep the last known clock value during a transient reconnect.
            }
        };

        commonStore.setIsSocketOpened(connectionStatus$.getValue() === CONNECTION_STATUS.OPENED);
        // Explicitly initialize the official DTrader market catalogue from the
        // shared TradeGrind API. The official store can mount before the public
        // socket is open; retry on OPENED/reconnect instead of leaving the whole
        // trader in its skeleton state after the first rejected request.
        const activeSymbolsStore = passthrough.root_store.active_symbols;
        const initializeActiveSymbols = () => {
            void activeSymbolsStore.setActiveSymbols().catch(error => {
                console.warn('[DTrader] Shared active-symbol initialization failed; will retry when the connection opens:', error);
            });
        };
        initializeActiveSymbols();

        const statusSubscription = connectionStatus$.subscribe(status => {
            commonStore.setIsSocketOpened(status === CONNECTION_STATUS.OPENED);
            if (status === CONNECTION_STATUS.OPENED) {
                void syncServerTime();
                initializeActiveSymbols();
            }
        });
        void syncServerTime();
        const interval = setInterval(() => void syncServerTime(), 30000);

        return () => {
            active = false;
            statusSubscription.unsubscribe();
            clearInterval(interval);
        };
    }, [passthrough]);

    return (
        <div className='tg-official-dtrader'>
            <MemoryRouter initialEntries={['/']}>
                <TranslationProvider defaultLang={language} i18nInstance={i18nInstance}>
                    <Suspense fallback={<div className='tg-official-dtrader__loading' />}>
                        <OfficialTrader passthrough={passthrough as any} />
                    </Suspense>
                </TranslationProvider>
            </MemoryRouter>
        </div>
    );
});

export default OfficialDTrader;
