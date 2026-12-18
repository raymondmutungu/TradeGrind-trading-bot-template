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

const waitForActiveSymbolsSocket = () => {
    const api = getTradeGrindApi();
    if (connectionStatus$.getValue() === CONNECTION_STATUS.OPENED && api.connection?.readyState === 1) {
        return Promise.resolve();
    }

    return new Promise<void>((resolve, reject) => {
        const subscription: { current?: { unsubscribe: () => void } } = {};
        const finish = (error?: Error) => {
            clearTimeout(timeout);
            subscription.current?.unsubscribe();
            if (error) reject(error);
            else resolve();
        };
        const timeout = setTimeout(
            () => finish(new Error('Timed out waiting for the Deriv connection to load market symbols.')),
            ACTIVE_SYMBOLS_SOCKET_TIMEOUT_MS
        );
        const checkConnection = (status: string) => {
            if (status !== CONNECTION_STATUS.OPENED) return;

            try {
                if (getTradeGrindApi().connection?.readyState === 1) finish();
            } catch (error) {
                finish(error instanceof Error ? error : new Error(String(error)));
            }
        };

        subscription.current = connectionStatus$.subscribe(checkConnection);
        // Cover the race where the shared socket opens before the listener is installed.
        checkConnection(connectionStatus$.getValue());
    });
};

const sendActiveSymbolsRequest = async (request: Record<string, unknown>) => {
    await waitForActiveSymbolsSocket();

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            getTradeGrindApi().send(request),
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

    // Do not let official DTrader send catalogue, time or contract requests
    // on the temporary public socket while TradeGrind is exchanging OAuth and
    // replacing it with the selected account's authenticated socket.
    await waitForAuthorizationHandover();
    // The DTrader active-symbol query runs as soon as its component mounts,
    // which can be before TradeGrind's public socket has finished opening.
    // Wait for that existing socket instead of leaving the market selector
    // waiting on a request sent during the WebSocket handshake.
    if (Object.prototype.hasOwnProperty.call(request, 'active_symbols')) {
        return sendActiveSymbolsRequest(request);
    }
    return getTradeGrindApi().send(request);
};

const subscribe = (request: Record<string, unknown>, callback: (response: any) => void) =>
    getTradeGrindApi().subscribe(request).subscribe(callback, callback);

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

    const ws = {
        activeSymbols,
        authorized: {
            activeSymbols,
            send: async (request: Record<string, unknown>) => sendThroughTradeGrind(request),
            subscribeProposalOpenContract,
        },
        buy: ({ proposal_id, price, passthrough }: { proposal_id: string; price: string | number; passthrough?: unknown }) =>
            sendThroughTradeGrind({ buy: proposal_id, price, ...(passthrough ? { passthrough } : {}) }),
        sell: (contract_id: number, bid_price: number) => getTradeGrindApi().send({ sell: contract_id, price: bid_price }),
        cancelContract: (contract_id: number) => getTradeGrindApi().send({ cancel: contract_id }),
        portfolio: () => getTradeGrindApi().send({ portfolio: 1 }),
        setOnReconnect: (callback: () => void) => { reconnectCallbacks.add(callback); ensureConnectionListener(); },
        removeOnReconnect: (callback?: () => void) => { if (callback) reconnectCallbacks.delete(callback); else reconnectCallbacks.clear(); },
        setOnDisconnect: (callback: () => void) => { disconnectCallbacks.add(callback); ensureConnectionListener(); },
        removeOnDisconnect: (callback?: () => void) => { if (callback) disconnectCallbacks.delete(callback); else disconnectCallbacks.clear(); },
        getTicksHistory: (request: Record<string, unknown>) => getTradeGrindApi().send(request),
        subscribeBalance,
        subscribeTransaction,
        contractUpdate: (contract_id: number, limit_order: Record<string, unknown>) =>
            getTradeGrindApi().send({ contract_update: 1, contract_id, limit_order }),
        contractUpdateHistory: (contract_id?: number) =>
            getTradeGrindApi().send({ contract_update_history: 1, ...(contract_id ? { contract_id } : {}) }),
        forget: (id: string) => getTradeGrindApi().forget(id),
        forgetAll: (...streams: string[]) => getTradeGrindApi().forgetAll(...streams),
        forgetStream: (id: string) => getTradeGrindApi().forget(id),
        send: (request: Record<string, unknown>) => sendThroughTradeGrind(request),
        // Required by the official @deriv/api useAPI/useSubscription hooks.
        // This returns the existing TradeGrind observable, not a new socket.
        subscribe: (request: Record<string, unknown>) => getTradeGrindApi().subscribe(request),
        subscribeProposal: (request: Record<string, unknown>, callback: (response: any) => void) =>
            subscribe({ proposal: 1, ...request }, callback),
        subscribeProposalOpenContract,
        subscribeTicks: (symbol: string, callback: (response: any) => void) =>
            subscribe({ ticks: symbol }, callback),
        subscribeTicksHistory: (request: Record<string, unknown>, callback: (response: any) => void) =>
            subscribe(request, callback),
        storage: {
            contractsFor: async (symbol: string) => {
                // Wait before even reading the optional SDK cache: it can be
                // backed by the same socket that OAuth is replacing.
                await waitForAuthorizationHandover();
                const storage = getTradeGrindApi().storage;
                // DerivAPIBasic used by TradeGrind does not always expose the
                // higher-level storage cache used by the standalone DTrader
                // app. Fall back to the documented contracts_for API request
                // through the same authenticated TradeGrind socket.
                const normalizeResponse = (response: any) => {
                    // Official DTrader's storage contract is the complete
                    // Deriv response: { contracts_for: { available, ... } }.
                    // Some TradeGrind SDK builds expose only the available
                    // array, so normalize that legacy shape at this boundary.
                    if (Array.isArray(response)) {
                        return { contracts_for: { available: response, non_available: [] } };
                    }
                    if (Array.isArray(response?.contracts_for?.available)) return response;
                    if (Array.isArray(response?.available)) {
                        return { ...response, contracts_for: response };
                    }
                    return response;
                };

                const response = storage?.contractsFor
                    ? await storage.contractsFor(symbol)
                    : await getTradeGrindApi().send({ contracts_for: symbol });
                return normalizeResponse(response);
            },
            has: (request: Record<string, unknown>) => {
                const storage = getTradeGrindApi().storage;
                if (!storage?.has) return Promise.resolve(false);
                return storage.has(request);
            },
            proposalOpenContract: (request: Record<string, unknown>) => {
                const storage = getTradeGrindApi().storage;
                if (!storage?.proposalOpenContract) throw new Error('Deriv contract cache is unavailable.');
                return storage.proposalOpenContract(request);
            },
            send: (request: Record<string, unknown>) => {
                const storage = getTradeGrindApi().storage;
                return storage?.send ? (Object.prototype.hasOwnProperty.call(request, 'buy') ? sendThroughTradeGrind(request) : storage.send(request)) : sendThroughTradeGrind(request);
            },
        },
        time: () => sendThroughTradeGrind({ time: 1 }),
        profitTable: (limit?: number, offset?: number, date_boundaries?: Record<string, unknown>) =>
            getTradeGrindApi().send({ profit_table: 1, description: 1, ...(limit !== undefined ? { limit } : {}), ...(offset !== undefined ? { offset } : {}), ...(date_boundaries || {}) }),
        statement: (limit?: number, offset?: number, properties?: Record<string, unknown>) =>
            getTradeGrindApi().send({ statement: 1, description: 1, ...(limit !== undefined ? { limit } : {}), ...(offset !== undefined ? { offset } : {}), ...(properties || {}) }),
        tradingTimes: (date: string) => sendThroughTradeGrind({ trading_times: date }),
        wait: (...responses: string[]) => getTradeGrindApi().expectResponse(...responses),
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
