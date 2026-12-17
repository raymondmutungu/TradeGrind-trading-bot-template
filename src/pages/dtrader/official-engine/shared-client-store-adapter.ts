import { isCryptocurrency } from '../../../../vendor/dtrader-template/packages/shared/src/utils/currency/currency';

/**
 * Read-only client-store facade for the official DTrader store contract.
 *
 * TradeGrind remains authoritative for account selection, authorization,
 * balance, logout and reconnect. This facade maps those values into the shape
 * the official trader reads and blocks account/session mutations from the
 * embedded trader.
 */
type TTradeGrindClient = {
    loginid: string;
    balance: string | number;
    currency: string;
    is_logged_in: boolean;
    is_virtual: boolean;
    is_options_blocked?: boolean;
    is_multipliers_only?: boolean;
    accounts?: Record<string, Record<string, unknown>>;
    account_list?: Array<Record<string, unknown>>;
};

type TOfficialAccount = {
    loginid: string;
    balance: number;
    currency: string;
    is_virtual: boolean;
    email: string;
    landing_company_shortcode: string;
    residence: string;
    token: string;
    session_start: number;
};

type TOfficialClientStoreFacade = {
    loginid: string;
    current_account: TOfficialAccount | null;
    account_list: Array<Record<string, unknown>>;
    accounts: Record<string, Record<string, unknown>>;
    balance: string | number;
    currency: string;
    is_logged_in: boolean;
    is_authorize: boolean;
    is_virtual: boolean;
    account_type: string;
    is_options_blocked: boolean;
    is_multipliers_only: boolean;
    email: string;
    email_address: string;
    residence: string;
    landing_company_shortcode: string;
    has_any_real_account: boolean;
    has_active_real_account: boolean;
    is_eu: boolean;
    is_eu_country: boolean;
    is_cr_account: boolean;
    is_mf_account: boolean;
    is_single_currency: boolean;
    clients_country: string;
    default_currency: string;
    is_crypto: (currency?: string) => boolean;
    is_client_store_initialized: boolean;
    is_logging_in: boolean;
    has_logged_out: boolean;
    setIsAuthorize: () => void;
    setEmail: () => void;
    setBalanceActiveAccount: () => void;
    responseAuthorize: () => void;
    setLoginId: () => void;
    setIsLoggingIn: () => void;
    setInitialized: () => void;
    setIsClientStoreInitialized: () => void;
    setLogout: () => void;
    selectCurrency: () => void;
    setShouldRedirectToLogin: () => void;
    responsePayoutCurrencies: () => void;
    removeTokenFromUrl: () => void;
    init: () => Promise<boolean>;
    logout: () => Promise<never>;
    switchAccount: (accountId: string, accountType: 'real' | 'demo') => Promise<never>;
    resetVirtualBalance: () => Promise<never>;
};

const SESSION_OWNERSHIP_ERROR =
    'TradeGrind manages the Deriv account session. Account switching and logout must be performed in TradeGrind.';

export const createOfficialClientStoreAdapter = <T extends object>(
    tradegrindClient: TTradeGrindClient,
    officialClientStore: T,
    isAuthorized: () => boolean = () => tradegrindClient.is_logged_in
): T & TOfficialClientStoreFacade => {
    const getCurrentAccount = (): TOfficialAccount | null => {
        if (!tradegrindClient.loginid || !tradegrindClient.is_logged_in || !isAuthorized()) return null;

        const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
        const numericBalance = Number(tradegrindClient.balance);

        return {
            loginid: tradegrindClient.loginid,
            balance: Number.isFinite(numericBalance) ? numericBalance : 0,
            currency: tradegrindClient.currency || 'USD',
            is_virtual: !!tradegrindClient.is_virtual,
            email: String(account.email ?? ''),
            landing_company_shortcode: String(account.landing_company_shortcode ?? account.landing_company_name ?? ''),
            residence: String(account.residence ?? account.country_code ?? ''),
            // The official trader receives an already-authorized shared WS.
            // It must not read or persist TradeGrind's OAuth token.
            token: '',
            session_start: 0,
        };
    };

    const overrides: Record<string, unknown> = {
        get loginid() {
            return tradegrindClient.loginid;
        },
        get current_account() {
            return getCurrentAccount();
        },
        get account_list() {
            return (tradegrindClient.account_list ?? []).map(account => ({
                loginid: String(account.loginid ?? ''),
                is_virtual: !!account.is_virtual,
                currency: String(account.currency ?? ''),
                email: String(account.email ?? ''),
                landing_company_shortcode: String(account.landing_company_shortcode ?? account.landing_company_name ?? ''),
                residence: String(account.residence ?? account.country_code ?? ''),
                country_code: String(account.country_code ?? account.residence ?? ''),
            }));
        },
        get accounts() {
            const mapped: Record<string, Record<string, unknown>> = {};
            Object.entries(tradegrindClient.accounts ?? {}).forEach(([loginid, account]) => {
                mapped[loginid] = {
                    loginid,
                    is_virtual: !!account.is_virtual,
                    currency: String(account.currency ?? ''),
                    email: String(account.email ?? ''),
                    landing_company_shortcode: String(account.landing_company_shortcode ?? account.landing_company_name ?? ''),
                    residence: String(account.residence ?? account.country_code ?? ''),
                    country_code: String(account.country_code ?? account.residence ?? ''),
                };
            });
            return mapped;
        },
        get balance() {
            return tradegrindClient.balance;
        },
        get currency() {
            return tradegrindClient.currency;
        },
        get is_logged_in() {
            return tradegrindClient.is_logged_in;
        },
        get is_authorize() {
            return isAuthorized();
        },
        get is_virtual() {
            return tradegrindClient.is_virtual;
        },
        get account_type() {
            return tradegrindClient.is_virtual ? 'demo' : 'real';
        },
        get is_options_blocked() {
            return !!tradegrindClient.is_options_blocked;
        },
        get is_multipliers_only() {
            return !!tradegrindClient.is_multipliers_only;
        },
        get email() {
            return String(tradegrindClient.accounts?.[tradegrindClient.loginid]?.email ?? '');
        },
        get email_address() {
            return String(tradegrindClient.accounts?.[tradegrindClient.loginid]?.email ?? '');
        },
        get residence() {
            const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
            return String(account.residence ?? account.country_code ?? '');
        },
        get landing_company_shortcode() {
            const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
            return String(account.landing_company_shortcode ?? account.landing_company_name ?? '');
        },
        get has_any_real_account() {
            return (tradegrindClient.account_list ?? []).some(account => !account.is_virtual);
        },
        get has_active_real_account() {
            return !tradegrindClient.is_virtual && tradegrindClient.is_logged_in;
        },
        get is_eu() {
            const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
            return String(account.landing_company_shortcode ?? account.landing_company_name ?? '') === 'maltainvest';
        },
        get is_eu_country() {
            const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
            return String(account.landing_company_shortcode ?? account.landing_company_name ?? '') === 'maltainvest';
        },
        get is_cr_account() {
            return tradegrindClient.loginid.startsWith('CR');
        },
        get is_mf_account() {
            return tradegrindClient.loginid.startsWith('MF');
        },
        get is_single_currency() {
            return true;
        },
        get clients_country() {
            const account = tradegrindClient.accounts?.[tradegrindClient.loginid] ?? {};
            return String(account.residence ?? account.country_code ?? '');
        },
        get default_currency() {
            return tradegrindClient.currency || 'USD';
        },
        is_crypto: (currency?: string) => isCryptocurrency(currency || tradegrindClient.currency),
        is_client_store_initialized: true,
        is_logging_in: false,
        is_logged_out: false,
        has_logged_out: false,
        setIsAuthorize: () => undefined,
        setEmail: () => undefined,
        setBalanceActiveAccount: () => undefined,
        responseAuthorize: () => undefined,
        setLoginId: () => undefined,
        setIsLoggingIn: () => undefined,
        setInitialized: () => undefined,
        setIsClientStoreInitialized: () => undefined,
        setLogout: () => undefined,
        selectCurrency: () => undefined,
        setShouldRedirectToLogin: () => undefined,
        responsePayoutCurrencies: () => undefined,
        removeTokenFromUrl: () => undefined,
        init: async () => true,
        logout: async () => {
            throw new Error(SESSION_OWNERSHIP_ERROR);
        },
        switchAccount: async () => {
            throw new Error(SESSION_OWNERSHIP_ERROR);
        },
        resetVirtualBalance: async () => {
            throw new Error(SESSION_OWNERSHIP_ERROR);
        },
    };

    return new Proxy(officialClientStore, {
        get(target, property) {
            if (typeof property === 'string' && property in overrides) {
                return overrides[property];
            }

            const value = Reflect.get(target, property, target);
            return typeof value === 'function' ? value.bind(target) : value;
        },
        set(target, property, value) {
            if (typeof property === 'string' && property in overrides) {
                return false;
            }
            return Reflect.set(target, property, value, target);
        },
    }) as T & TOfficialClientStoreFacade;
};
