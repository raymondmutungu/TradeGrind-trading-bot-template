/**
 * Shared-session adapter for Deriv's official DTrader engine.
 *
 * This adapter deliberately does not construct a WebSocket, authorize an account,
 * or persist tokens. Every request/subscription is delegated to TradeGrind's
 * existing api_base.api instance. The getter is evaluated for each operation so
 * a TradeGrind reconnect/account-session replacement is picked up automatically.
 */
import { api_base } from '@/external/bot-skeleton';
import { CONNECTION_STATUS, connectionStatus$, isAuthorizing$ } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';

type TDerivSubscription = {
    subscribe: (
        onData: (response: any) => void,
        onError?: (response: any) => void
    ) => { unsubscribe?: () => void };
};

type TDerivApi = {
    connection?: { readyState: number };
    send: (request: Record<string, unknown>) => Promise<any>;
    subscribe: (request: Record<string, unknown>) => TDerivSubscription;
    activeSymbols?: (mode?: string) => Promise<any>;
    forget: (id: string) => Promise<any>;
    forgetAll: (...streams: string[]) => Promise<any>;
    expectResponse: (...responses: string[]) => Promise<any>;
    storage?: {
        contractsFor: (symbol: string) => Promise<any>;
        has: (request: Record<string, unknown>) => Promise<boolean>;
        proposalOpenContract: (request: Record<string, unknown>) => Promise<any>;
        send?: (request: Record<string, unknown>) => Promise<any>;
    };
};

const ACTIVE_SYMBOLS_SOCKET_TIMEOUT_MS = 10000;
const ACTIVE_SYMBOLS_RESPONSE_TIMEOUT_MS = 10000;

const recordPreviewTransportTrace = (
    request: Record<string, unknown>,
    startedAt: number,
    response?: any,
    error?: unknown
) => {
    if (typeof window === 'undefined' || window.location.hostname !== 'tradegrind-dtrader-pr41-preview.onrender.com') return;
    const diagnosticWindow = window as any;
    const trace = diagnosticWindow.__TG_DTRADER_TRANSPORT_TRACE__ ?? [];
    trace.push({
        timestamp: new Date().toISOString(),
        request: {
            type: Object.keys(request)[0] ?? 'unknown',
            symbol: request.ticks_history ?? request.ticks,
            count: request.count,
            style: request.style,
            granularity: request.granularity,
            subscribe: request.subscribe,
        },
        elapsedMs: Date.now() - startedAt,
        ok: !error && !response?.error,
        responseType: response?.msg_type,
        historyCount: response?.history?.prices?.length ?? response?.candles?.length ?? null,
        historyTimesCount: response?.history?.times?.length ?? null,
        responseError: response?.error
            ? { code: response.error.code, message: response.error.message }
            : undefined,
        echoRequest: response?.echo_req,
        error: error
            ? {
                  message: error instanceof Error ? error.message : undefined,
                  code: (error as any)?.code ?? (error as any)?.error?.code,
                  apiError: (error as any)?.error ?? (error as any)?.response?.error,
                  echoRequest: (error as any)?.echo_req ?? (error as any)?.response?.echo_req,
                  details: (() => {
                      try {
                          return JSON.stringify(error).slice(0, 1500);
                      } catch {
                          return String(error);
                      }
                  })(),
              }
            : undefined,
    });
    if (trace.length > 100) trace.splice(0, trace.length - 100);
    diagnosticWindow.__TG_DTRADER_TRANSPORT_TRACE__ = trace;
};

/**
 * Returns the currently active TradeGrind API object.
 *
 * Kept public for the official BinarySocket compatibility boundary. Callers
 * must never retain this object across reconnects; resolve it for each use.
 */
export const getTradeGrindApi = (): TDerivApi => {
    const api = api_base.api as unknown as TDerivApi | null;
    if (!api || typeof api.send !== 'function' || typeof api.subscribe !== 'function') {
        throw new Error('TradeGrind Deriv session is not connected.');
    }
    return api;
};

// Fail closed: new DTrader purchases are Demo-only until a separate
// explicit Real-account enable-and-confirm flow is implemented.
let isDemoAccountForPurchases: () => boolean = () => false;

export const setDemoAccountPurchaseGuard = (guard: () => boolean) => {
    isDemoAccountForPurchases = guard;
    return () => {
        if (isDemoAccountForPurchases === guard) isDemoAccountForPurchases = () => false;
    };
};

export const assertDemoPurchaseAllowed = () => {
    if (!isDemoAccountForPurchases()) {
        throw new Error('DTrader purchases are currently restricted to an authorized Demo account.');
    }
};

export const getDemoOnlyPurchaseErrorResponse = (request: Record<string, unknown>) => {
    if (!Object.prototype.hasOwnProperty.call(request, 'buy') || isDemoAccountForPurchases()) return null;

    return {
        echo_req: request,
        error: {
            code: 'DemoOnly',
            message: 'DTrader purchases are currently restricted to an authorized Demo account.',
        },
        msg_type: 'buy',
    };
};

const waitForAuthorizationHandover = () => {
    if (!isAuthorizing$.getValue()) return Promise.resolve();

    return new Promise<void>((resolve, reject) => {
        const subscription: { current?: { unsubscribe: () => void } } = {};
        const timeout = setTimeout(() => {
            subscription.current?.unsubscribe();
            reject(new Error('Timed out waiting for the Deriv account session to finish connecting.'));
        }, 20000);
        const finish = () => {
            clearTimeout(timeout);
            subscription.current?.unsubscribe();
            resolve();
        };
        subscription.current = isAuthorizing$.subscribe(isAuthorizing => {
            if (!isAuthorizing) finish();
        });
        // Close the check/subscribe race if authorization completed just
        // before the BehaviorSubject subscription was installed.
        if (!isAuthorizing$.getValue()) finish();
    });
};

/**
 * Wait for the current TradeGrind API instance to exist and its WebSocket to be
 * open. DTrader can mount while APIBase is still creating/replacing the socket;
 * checking getTradeGrindApi() before waiting made those first requests fail
 * immediately, leaving the official trader's skeleton UI on screen.
 *
 * Always return the API instance that was verified ready so callers do not
 * accidentally send through a stale instance captured before reconnect.
 */
const waitForTradeGrindSocket = (
    timeoutMs = ACTIVE_SYMBOLS_SOCKET_TIMEOUT_MS,
    timeoutMessage = 'Timed out waiting for the TradeGrind Deriv connection to become ready.'
): Promise<TDerivApi> => {
    const getReadyApi = (): TDerivApi | null => {
        const api = api_base.api as unknown as TDerivApi | null;
        if (!api || typeof api.send !== 'function' || typeof api.subscribe !== 'function') return null;
        return api.connection?.readyState === 1 ? api : null;
    };

    const readyApi = getReadyApi();
    if (readyApi) return Promise.resolve(readyApi);

    return new Promise<TDerivApi>((resolve, reject) => {
        const subscription: { current?: { unsubscribe: () => void } } = {};
        let settled = false;
        const finish = (api?: TDerivApi, error?: Error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            subscription.current?.unsubscribe();
            if (error) reject(error);
            else if (api) resolve(api);
            else reject(new Error(timeoutMessage));
        };
        const checkConnection = () => {
            const api = getReadyApi();
            if (api) finish(api);
        };
        const timeout = setTimeout(
            () => finish(undefined, new Error(timeoutMessage)),
            timeoutMs
        );

        subscription.current = connectionStatus$.subscribe(checkConnection);
        // BehaviorSubject emits immediately. If it found a ready API before the
        // subscription handle was assigned, clean it up now.
        if (settled) subscription.current.unsubscribe();
        else checkConnection();
    });
};

const sendActiveSymbolsRequest = async (request: Record<string, unknown>) => {
    const api = await waitForTradeGrindSocket(
        ACTIVE_SYMBOLS_SOCKET_TIMEOUT_MS,
        'Timed out waiting for the Deriv connection to load market symbols.'
    );

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            api.send(request),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(
                    () => reject(new Error('Timed out waiting for Deriv market symbols.')),
                    ACTIVE_SYMBOLS_RESPONSE_TIMEOUT_MS
                );
            }),
        ]);
    } finally {
        if (timeout) clearTimeout(timeout);
    }
};

const sendThroughTradeGrind = async (request: Record<string, unknown>) => {
    const blockedResponse = getDemoOnlyPurchaseErrorResponse(request);
    if (blockedResponse) {
        // Resolve a normal Deriv-shaped error so the official TradeStore can
        // clear its loading state without ever sending a Real-account purchase.
        return blockedResponse;
    }

    const startedAt = Date.now();
    try {
        // Do not let official DTrader send catalogue, time or contract requests
        // on the temporary public socket while TradeGrind is exchanging OAuth.
        await waitForAuthorizationHandover();

        let response: any;
        if (Object.prototype.hasOwnProperty.call(request, 'active_symbols')) {
            response = await sendActiveSymbolsRequest(request);
        } else {
            // All requests use the current authenticated TradeGrind socket.
            const api = await waitForTradeGrindSocket();
            response = await api.send(request);
        }

        // Preview-only diagnostics: capture catalogue/time requests too, not
        // just storage.send history requests. This does not alter API behavior.
        recordPreviewTransportTrace(request, startedAt, response);
        return response;
    } catch (error) {
        recordPreviewTransportTrace(request, startedAt, undefined, error);
        throw error;
    }
};

const createDeferredSubscription = (request: Record<string, unknown>): TDerivSubscription => ({
    subscribe: (onData, onError) => {
        let cancelled = false;
        let activeSubscription: { unsubscribe?: () => void } | undefined;

        const subscriptionStartedAt = Date.now();
        void waitForAuthorizationHandover()
            .then(() => waitForTradeGrindSocket())
            .then(api => {
                if (cancelled) return;
                activeSubscription = api.subscribe(request).subscribe(
                    response => {
                        recordPreviewTransportTrace(request, Date.now(), response);
                        onData(response);
                    },
                    response => {
                        recordPreviewTransportTrace(request, Date.now(), undefined, response?.error ?? response);
                        onError?.(response);
                    }
                );
                recordPreviewTransportTrace(request, subscriptionStartedAt, { msg_type: 'subscription_created' });
            })
            .catch(error => {
                if (cancelled) return;
                recordPreviewTransportTrace(request, subscriptionStartedAt, undefined, error);
                onError?.({
                    error: {
                        code: 'ConnectionUnavailable',
                        message: error instanceof Error ? error.message : String(error),
                    },
                });
            });

        return {
            unsubscribe: () => {
                cancelled = true;
                activeSubscription?.unsubscribe?.();
            },
        };
    },
});

const subscribe = (request: Record<string, unknown>, callback: (response: any) => void) =>
    createDeferredSubscription(request).subscribe(callback, callback);

/**
 * Implements the WS surface consumed by @deriv/trader using the already
 * authenticated TradeGrind DerivAPIBasic instance.
 */
export const createOfficialTraderWebSocket = () => {
    // DerivAPIBasic exposes the stable request interface through send().
    // Do not call api.activeSymbols(mode): that convenience method expects a
    // request object in some SDK builds, while this adapter passes a string.
    // Sending the documented request shape also matches APIBase.getActiveSymbols.
    const activeSymbols = (mode: 'brief' | 'full' | 'string' = 'brief') =>
        sendThroughTradeGrind({ active_symbols: mode });

    const subscribeProposalOpenContract = (contract_id: number | null, callback: (response: any) => void) =>
        subscribe(
            { proposal_open_contract: 1, ...(contract_id ? { contract_id } : {}) },
            callback
        );
    const subscribeBalance = (callback: (response: any) => void) => subscribe({ balance: 1 }, callback);
    const subscribeTransaction = (callback: (response: any) => void) => subscribe({ transaction: 1 }, callback);
    const reconnectCallbacks = new Set<() => void>();
    const disconnectCallbacks = new Set<() => void>();
    let hasSeenFirstOpen = connectionStatus$.getValue() === CONNECTION_STATUS.OPENED;
    let connectionStatusSubscription: { unsubscribe: () => void } | undefined;

    const ensureConnectionListener = () => {
        if (connectionStatusSubscription) return;
        connectionStatusSubscription = connectionStatus$.subscribe(status => {
            if (status === CONNECTION_STATUS.OPENED) {
                if (hasSeenFirstOpen) reconnectCallbacks.forEach(callback => callback());
                hasSeenFirstOpen = true;
            } else if (status === CONNECTION_STATUS.CLOSED) {
                disconnectCallbacks.forEach(callback => callback());
            }
        });
    };

    const getContractsFor = async (symbol: string) => {
    // DTrader briefly calls contracts_for before its selected market is ready.
    // Do not send an empty symbol to Deriv; return the normal empty response
    // shape and let the selector request contracts after a real symbol is chosen.
    const normalizedSymbol = typeof symbol === 'string' ? symbol.trim() : '';
    if (!normalizedSymbol) {
        return { contracts_for: { available: [], non_available: [] } };
    }

    await waitForAuthorizationHandover();
    const api = await waitForTradeGrindSocket();
    const storage = api.storage;
    // Official DTrader's storage contract is the complete Deriv response:
    // { contracts_for: { available, non_available } }. Some TradeGrind SDK
    // builds expose only the available array, so normalize at this boundary.
    const normalizeResponse = (response: any) => {
        if (Array.isArray(response)) {
            return { contracts_for: { available: response, non_available: [] } };
        }
        if (Array.isArray(response?.contracts_for?.available)) return response;
        if (Array.isArray(response?.available)) {
            return { ...response, contracts_for: response };
        }
        return response;
    };
    const request = { contracts_for: normalizedSymbol };
    const startedAt = Date.now();
    try {
        const response = storage?.contractsFor
            ? await storage.contractsFor(normalizedSymbol)
            : await api.send(request);
        recordPreviewTransportTrace(request, startedAt, response);
        return normalizeResponse(response);
    } catch (error) {
        recordPreviewTransportTrace(request, startedAt, undefined, error);
        throw error;
    }
};

const ws = {
        activeSymbols,
        authorized: {
            activeSymbols,
            send: async (request: Record<string, unknown>) => sendThroughTradeGrind(request),
            subscribeProposalOpenContract,
        },
        buy: ({ proposal_id, price, passthrough }: { proposal_id: string; price: string | number; passthrough?: unknown }) =>
            sendThroughTradeGrind({ buy: proposal_id, price, ...(passthrough ? { passthrough } : {}) }),
        sell: (contract_id: number, bid_price: number) => sendThroughTradeGrind({ sell: contract_id, price: bid_price }),
        cancelContract: (contract_id: number) => sendThroughTradeGrind({ cancel: contract_id }),
        portfolio: () => sendThroughTradeGrind({ portfolio: 1 }),
        setOnReconnect: (callback: () => void) => { reconnectCallbacks.add(callback); ensureConnectionListener(); },
        removeOnReconnect: (callback?: () => void) => { if (callback) reconnectCallbacks.delete(callback); else reconnectCallbacks.clear(); },
        setOnDisconnect: (callback: () => void) => { disconnectCallbacks.add(callback); ensureConnectionListener(); },
        removeOnDisconnect: (callback?: () => void) => { if (callback) disconnectCallbacks.delete(callback); else disconnectCallbacks.clear(); },
        getTicksHistory: (request: Record<string, unknown>) => sendThroughTradeGrind(request),
        subscribeBalance,
        subscribeTransaction,
        contractUpdate: (contract_id: number, limit_order: Record<string, unknown>) =>
            sendThroughTradeGrind({ contract_update: 1, contract_id, limit_order }),
        contractUpdateHistory: (contract_id?: number) =>
            sendThroughTradeGrind({ contract_update_history: 1, ...(contract_id ? { contract_id } : {}) }),
        forget: async (id: string) => {
            await waitForAuthorizationHandover();
            const api = await waitForTradeGrindSocket();
            return api.forget(id);
        },
        forgetAll: async (...streams: string[]) => {
            await waitForAuthorizationHandover();
            const api = await waitForTradeGrindSocket();
            return api.forgetAll(...streams);
        },
        forgetStream: async (id: string) => {
            await waitForAuthorizationHandover();
            const api = await waitForTradeGrindSocket();
            return api.forget(id);
        },
        send: (request: Record<string, unknown>) => sendThroughTradeGrind(request),
        contractsFor: getContractsFor,
        // Required by the official @deriv/api useAPI/useSubscription hooks.
        // This returns the existing TradeGrind observable, not a new socket.
        subscribe: (request: Record<string, unknown>) => createDeferredSubscription(request),
        subscribeProposal: (request: Record<string, unknown>, callback: (response: any) => void) =>
            subscribe({ proposal: 1, ...request }, callback),
        subscribeProposalOpenContract,
        subscribeTicks: (symbol: string, callback: (response: any) => void) =>
            subscribe({ ticks: symbol }, callback),
        subscribeTicksHistory: (request: Record<string, unknown>, callback: (response: any) => void) =>
            subscribe(request, callback),
        storage: {
            contractsFor: getContractsFor,
            has: async (request: Record<string, unknown>) => {
                await waitForAuthorizationHandover();
                const api = await waitForTradeGrindSocket();
                if (!api.storage?.has) return false;
                return api.storage.has(request);
            },
            proposalOpenContract: async (request: Record<string, unknown>) => {
                await waitForAuthorizationHandover();
                const api = await waitForTradeGrindSocket();
                if (!api.storage?.proposalOpenContract) throw new Error('Deriv contract cache is unavailable.');
                return api.storage.proposalOpenContract(request);
            },
            send: async (request: Record<string, unknown>) => {
                if (Object.prototype.hasOwnProperty.call(request, 'buy')) return sendThroughTradeGrind(request);
                await waitForAuthorizationHandover();
                const api = await waitForTradeGrindSocket();
                const startedAt = Date.now();
                try {
                    const response = api.storage?.send ? await api.storage.send(request) : await api.send(request);
                    recordPreviewTransportTrace(request, startedAt, response);
                    return response;
                } catch (error) {
                    recordPreviewTransportTrace(request, startedAt, undefined, error);
                    throw error;
                }
            },
        },
        time: () => sendThroughTradeGrind({ time: 1 }),
        profitTable: (limit?: number, offset?: number, date_boundaries?: Record<string, unknown>) =>
            sendThroughTradeGrind({ profit_table: 1, description: 1, ...(limit !== undefined ? { limit } : {}), ...(offset !== undefined ? { offset } : {}), ...(date_boundaries || {}) }),
        statement: (limit?: number, offset?: number, properties?: Record<string, unknown>) =>
            sendThroughTradeGrind({ statement: 1, description: 1, ...(limit !== undefined ? { limit } : {}), ...(offset !== undefined ? { offset } : {}), ...(properties || {}) }),
        tradingTimes: (date: string) => sendThroughTradeGrind({ trading_times: date }),
        wait: async (...responses: string[]) => {
            await waitForAuthorizationHandover();
            const api = await waitForTradeGrindSocket();
            return api.expectResponse(...responses);
        },
        dispose: () => {
            connectionStatusSubscription?.unsubscribe();
            connectionStatusSubscription = undefined;
            reconnectCallbacks.clear();
            disconnectCallbacks.clear();
        },
    };

    return ws;
};

export type TOfficialTraderWebSocket = ReturnType<typeof createOfficialTraderWebSocket>;
