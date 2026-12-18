import React, { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { ToastContainer } from 'react-toastify';
import AuthLoadingWrapper from '@/components/auth-loading-wrapper';
import useLiveChat from '@/components/chat/useLiveChat';
import ChunkLoader from '@/components/loader/chunk-loader';
import { getUrlBase } from '@/components/shared';
import TransactionDetailsModal from '@/components/transaction-details';
import { api_base, ApiHelpers, ServerTime } from '@/external/bot-skeleton';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import useDevMode from '@/hooks/useDevMode';
import { useStore } from '@/hooks/useStore';
import useThemeSwitcher from '@/hooks/useThemeSwitcher';
import { ThemeProvider } from '@deriv-com/quill-ui';
import { setSmartChartsPublicPath } from '@deriv-com/smartcharts-champion';
import { localize } from '@deriv-com/translations';
import Audio from '../components/audio';
import BlocklyLoading from '../components/blockly-loading';
import BotStopped from '../components/bot-stopped';
import BotBuilder from '../pages/bot-builder';
import Main from '../pages/main';
import './app.scss';
import 'react-toastify/dist/ReactToastify.css';
import '../components/bot-notification/bot-notification.scss';

// Show the workspace quickly; the public Deriv socket continues connecting in the background.
const WORKSPACE_STARTUP_RELEASE_TIMEOUT_MS = 1500;
const API_CONNECTION_WARNING_TIMEOUT_MS = 5000;
const ACTIVE_SYMBOLS_WAIT_TIMEOUT_MS = 15000;
const ACTIVE_SYMBOLS_FETCH_TIMEOUT_MS = 12000;

const AppContent = observer(() => {
    const [is_api_initialized, setIsApiInitialized] = React.useState(false);
    const [is_loading, setIsLoading] = React.useState(true);
    const [hasStartupTimedOut, setHasStartupTimedOut] = React.useState(false);

    const store = useStore();
    const { app, transactions, common, client } = store;
    const { is_dark_mode_on } = useThemeSwitcher();

    const { recovered_transactions, recoverPendingContracts } = transactions;
    const is_subscribed_to_msg_listener = React.useRef(false);
    const msg_listener = React.useRef(null);
    const activeSymbolsWaitRef = React.useRef(null);
    const activeSymbolsTimeoutRef = React.useRef(null);
    const activeSymbolsLoadInProgressRef = React.useRef(false);
    const { connectionStatus } = useApiBase();

    useDevMode();

    const livechat_client_information = {
        is_client_store_initialized: client?.is_logged_in ? true : !!client,
        is_logged_in: client?.is_logged_in,
        loginid: client?.loginid,
        currency: client?.currency,
        residence: client?.residence,
        email: '',
        first_name: '',
        last_name: '',
    };

    useLiveChat(livechat_client_information);

    useEffect(() => {
        if (connectionStatus === CONNECTION_STATUS.OPENED) {
            setIsApiInitialized(true);
            setHasStartupTimedOut(false);
            common.setSocketOpened(true);
        } else {
            common.setSocketOpened(false);
        }
    }, [common, connectionStatus]);

    // Release the workspace after a short grace period instead of making the
    // whole app wait up to five seconds for public market data.
    // The Deriv socket continues connecting in the background; trade controls
    // remain governed by their existing connection and authorization guards.
    useEffect(() => {
        if (connectionStatus === CONNECTION_STATUS.OPENED || is_api_initialized) return;

        const startupTimer = setTimeout(() => {
            console.info('[TradeGrind] Opening the workspace while the public Deriv connection continues in the background.');
            setIsApiInitialized(true);
        }, WORKSPACE_STARTUP_RELEASE_TIMEOUT_MS);

        return () => clearTimeout(startupTimer);
    }, [connectionStatus, is_api_initialized]);

    // Keep the slower-connection warning independent from the early workspace
    // release so users can still use the app while the socket is reconnecting.
    useEffect(() => {
        if (connectionStatus === CONNECTION_STATUS.OPENED || hasStartupTimedOut) return;

        const warningTimer = setTimeout(() => {
            setHasStartupTimedOut(true);
        }, API_CONNECTION_WARNING_TIMEOUT_MS);

        return () => clearTimeout(warningTimer);
    }, [connectionStatus, hasStartupTimedOut]);

    const { current_language } = common;
    const html = document.documentElement;
    React.useEffect(() => {
        html?.setAttribute('lang', current_language.toLowerCase());
        html?.setAttribute('dir', current_language.toLowerCase() === 'ar' ? 'rtl' : 'ltr');
    }, [current_language, html]);

    const handleMessage = React.useCallback(
        ({ data }) => {
            if (data?.msg_type === 'proposal_open_contract' && !data?.error) {
                const { proposal_open_contract } = data;
                if (
                    proposal_open_contract?.status !== 'open' &&
                    !recovered_transactions?.includes(proposal_open_contract?.contract_id)
                ) {
                    recoverPendingContracts(proposal_open_contract);
                }
            }
        },
        [recovered_transactions, recoverPendingContracts]
    );

    React.useEffect(() => {
        setSmartChartsPublicPath(getUrlBase('/js/smartcharts/'));
    }, []);

    React.useEffect(() => {
        if (!is_subscribed_to_msg_listener.current && client.is_logged_in && is_api_initialized && api_base?.api) {
            is_subscribed_to_msg_listener.current = true;
            msg_listener.current = api_base.api.onMessage()?.subscribe(handleMessage);
        }
        return () => {
            if (is_subscribed_to_msg_listener.current && msg_listener.current) {
                is_subscribed_to_msg_listener.current = false;
                msg_listener.current.unsubscribe?.();
                msg_listener.current = null;
            }
        };
    }, [is_api_initialized, client.is_logged_in, client.loginid, handleMessage, connectionStatus]);

    const init = () => {
        ServerTime.init(common);
        app.setDBotEngineStores();
        ApiHelpers.setInstance(app.api_helpers_store);
        import('@/utils/gtm')
            .then(({ default: GTM }) => GTM.init(store))
            .catch(error => console.warn('[TradeGrind] Optional analytics initialization failed:', error));
    };

    const clearActiveSymbolsWait = () => {
        if (activeSymbolsWaitRef.current) {
            clearInterval(activeSymbolsWaitRef.current);
            activeSymbolsWaitRef.current = null;
        }
        if (activeSymbolsTimeoutRef.current) {
            clearTimeout(activeSymbolsTimeoutRef.current);
            activeSymbolsTimeoutRef.current = null;
        }
    };

    const changeActiveSymbolLoadingState = () => {
        if (activeSymbolsLoadInProgressRef.current) return;
        if (connectionStatus !== CONNECTION_STATUS.OPENED) {
            setIsLoading(false);
            return;
        }

        const retrieveActiveSymbols = async () => {
            if (activeSymbolsLoadInProgressRef.current) return;
            const activeSymbols = ApiHelpers?.instance?.active_symbols;
            if (!activeSymbols) return;

            activeSymbolsLoadInProgressRef.current = true;
            clearActiveSymbolsWait();

            let fetchTimeout;
            try {
                await Promise.race([
                    Promise.resolve(activeSymbols.retrieveActiveSymbols(true)),
                    new Promise((_, reject) => {
                        fetchTimeout = setTimeout(
                            () => reject(new Error('Active symbols retrieval timed out')),
                            ACTIVE_SYMBOLS_FETCH_TIMEOUT_MS
                        );
                    }),
                ]);
            } catch (error) {
                console.error('[TradeGrind] Active symbols could not be loaded; opening the workspace anyway:', error);
            } finally {
                clearTimeout(fetchTimeout);
                activeSymbolsLoadInProgressRef.current = false;
                setIsLoading(false);
            }
        };

        if (ApiHelpers?.instance?.active_symbols) {
            void retrieveActiveSymbols();
            return;
        }

        clearActiveSymbolsWait();
        activeSymbolsWaitRef.current = setInterval(() => {
            if (ApiHelpers?.instance?.active_symbols) {
                void retrieveActiveSymbols();
            }
        }, 500);

        activeSymbolsTimeoutRef.current = setTimeout(() => {
            clearActiveSymbolsWait();
            console.warn('[TradeGrind] Active symbols were not ready in time; opening the workspace without them.');
            setIsLoading(false);
        }, ACTIVE_SYMBOLS_WAIT_TIMEOUT_MS);
    };

    React.useEffect(() => {
        if (is_api_initialized) {
            try {
                init();
                // Render the workspace as soon as its stores are initialized.
                // Active-symbol retrieval continues in the background; APIBase keeps
                // the Run control disabled until the market data is ready.
                setIsLoading(false);
                if (!client.is_logged_in) {
                    changeActiveSymbolLoadingState();
                }
            } catch (error) {
                console.error('[TradeGrind] Workspace initialization failed:', error);
                setIsLoading(false);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [is_api_initialized]);

    React.useEffect(() => {
        if (client.is_logged_in && is_api_initialized) {
            changeActiveSymbolLoadingState();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [is_api_initialized, client.loginid]);

    React.useEffect(
        () => () => {
            clearActiveSymbolsWait();
        },
        []
    );

    if (common?.error) return null;

    return is_loading ? (
        <ChunkLoader message={localize('Initializing Deriv Bot account...')} />
    ) : (
        <AuthLoadingWrapper>
            {hasStartupTimedOut && (
                <div className='tradegrind-connection-warning' role='alert'>
                    <span>{localize('Our platform is taking longer than expected to reconnect. Check your internet connection, then retry.')}</span>
                    <button type='button' onClick={() => window.location.reload()}>
                        {localize('Retry')}
                    </button>
                </div>
            )}
            <ThemeProvider theme={is_dark_mode_on ? 'dark' : 'light'}>
                <BlocklyLoading />
                <div className='bot-dashboard bot' data-testid='dt_bot_dashboard'>
                    <Audio />
                    <Main />
                    <BotBuilder />
                    <BotStopped />
                    <TransactionDetailsModal />
                    <ToastContainer limit={3} draggable={false} />
                </div>
            </ThemeProvider>
        </AuthLoadingWrapper>
    );
});

export default AppContent;
