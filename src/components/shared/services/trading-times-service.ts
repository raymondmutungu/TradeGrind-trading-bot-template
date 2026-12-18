import { api_base } from '../../../external/bot-skeleton/services/api/api-base';
import { isAuthorizing$ } from '../../../external/bot-skeleton/services/api/observables/connection-status-stream';
import { activeSymbolCategorizationService } from '../../../services/active-symbol-categorization.service';

// API Response interfaces for trading times
interface TradingTimesApiResponse {
    trading_times?: {
        markets: Array<{
            name: string;
            submarkets?: Array<{
                name: string;
                symbols?: Array<{
                    symbol: string;
                    display_name: string;
                }>;
            }>;
        }>;
    };
    error?: {
        message?: string;
        code?: string;
    };
}

interface CachedTradingTimes {
    markets: Array<{
        name: string;
        submarkets?: Array<{
            name: string;
            symbols?: Array<{
                symbol: string;
                display_name: string;
            }>;
        }>;
    }>;
}

class TradingTimesService {
    private trading_times_cache: CachedTradingTimes | null = null;
    private cache_expiry: number = 0;
    private readonly CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
    private readonly FETCH_TIMEOUT_MS = 10000; // 10 seconds

    /**
     * Get trading times data with caching
     * Now relies entirely on API data - no hardcoded fallbacks
     */
    async getTradingTimes(): Promise<CachedTradingTimes> {
        const now = Date.now();

        // Return cached data if still valid
        if (this.trading_times_cache && now < this.cache_expiry && this.trading_times_cache.markets) {
            return this.trading_times_cache;
        }

        try {
            const trading_times = await this.fetchTradingTimes();

            if (!trading_times?.markets || !Array.isArray(trading_times.markets)) {
                throw new Error('Invalid trading times data structure received from API');
            }

            // Translate any API-returned category names
            const translated_trading_times = activeSymbolCategorizationService.translateTradingTimesData(trading_times);

            this.trading_times_cache = translated_trading_times;
            this.cache_expiry = now + this.CACHE_DURATION_MS;

            return translated_trading_times;
        } catch (error) {
            console.error('Failed to fetch trading times:', error);
            throw error;
        }
    }

    /**
     * Wait until TradeGrind has completed its OAuth handover and the current
     * shared WebSocket is open. Sending trading_times while the public socket
     * is being replaced leaves the request pending until the fetch timeout.
     */
    private async waitForSessionReady() {
        if (isAuthorizing$.getValue()) {
            await new Promise<void>((resolve, reject) => {
                let subscription: { unsubscribe: () => void } | undefined;
                const timeout = setTimeout(() => {
                    subscription?.unsubscribe();
                    reject(new Error('Timed out waiting for the Deriv account session to finish connecting.'));
                }, 15000);
                const finish = () => {
                    clearTimeout(timeout);
                    subscription?.unsubscribe();
                    resolve();
                };
                subscription = isAuthorizing$.subscribe(isAuthorizing => {
                    if (!isAuthorizing) finish();
                });
                if (!isAuthorizing$.getValue()) finish();
            });
        }

        const api = api_base.api;
        if (!api) throw new Error('API connection not available for fetching trading times');

        const connection = api.connection;
        const readyState = Number(connection.readyState);
        if (readyState === 1) return api;
        if (readyState !== 0) throw new Error('Deriv WebSocket is not available for fetching trading times');

        await new Promise<void>((resolve, reject) => {
            let timeout: ReturnType<typeof setTimeout>;
            const cleanup = () => {
                clearTimeout(timeout);
                connection.removeEventListener('open', handleOpen);
                connection.removeEventListener('close', handleClose);
            };
            const handleOpen = () => {
                cleanup();
                resolve();
            };
            const handleClose = () => {
                cleanup();
                reject(new Error('Deriv WebSocket closed before trading times could be requested'));
            };

            connection.addEventListener('open', handleOpen);
            connection.addEventListener('close', handleClose);
            timeout = setTimeout(() => {
                cleanup();
                reject(new Error('Timed out waiting for Deriv WebSocket to open for trading times'));
            }, 15000);

            const currentReadyState = Number(connection.readyState);
            if (currentReadyState === 1) handleOpen();
            else if (currentReadyState > 1) handleClose();
        });

        // The account may have switched while this request was waiting for
        // the socket. Never send on the replaced API object.
        if (api_base.api !== api) return this.waitForSessionReady();
        return api;
    }

    /**
     * Fetch trading times from API
     */
    private async fetchTradingTimes(): Promise<CachedTradingTimes> {
        try {
            // Wait for the OAuth handover and socket open first. The API
            // response timeout must measure only the request, not the time
            // spent waiting for the connection to become usable.
            const api = await this.waitForSessionReady();
            const tradingTimesPromise = api.send({ trading_times: new Date().toISOString().split('T')[0] });

            let timeoutId: ReturnType<typeof setTimeout> | undefined;
            const timeout = new Promise<never>((_, reject) => {
                timeoutId = setTimeout(
                    () => reject(new Error('Trading times fetch timeout')),
                    this.FETCH_TIMEOUT_MS
                );
            });

            let apiResult: unknown;
            try {
                apiResult = await Promise.race([tradingTimesPromise, timeout]);
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
            }

            const { trading_times, error } = apiResult as TradingTimesApiResponse;

            if (error && Object.keys(error).length > 0) {
                throw new Error(`Trading times API error: ${error.message || 'Unknown error'}`);
            }

            if (!trading_times?.markets || !Array.isArray(trading_times.markets)) {
                throw new Error('Invalid trading times data structure received from API');
            }

            return trading_times;
        } catch (error) {
            console.error('Failed to fetch trading times from API:', error);
            throw error;
        }
    }

    /**
     * Clear cached trading times data
     */
    clearCache(): void {
        this.trading_times_cache = null;
        this.cache_expiry = 0;
    }

    /**
     * Check if cache is valid
     */
    isCacheValid(): boolean {
        return this.trading_times_cache !== null && Date.now() < this.cache_expiry;
    }
}

// Export singleton instance
export const tradingTimesService = new TradingTimesService();
