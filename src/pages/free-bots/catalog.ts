/**
 * Community-sourced Deriv DBot XML catalog.
 *
 * The XML files remain hosted by their original GitHub creators. TradeGrind does not
 * rewrite strategy logic or claim creator performance. Every import must be reviewed
 * and demo-tested before any real-account use.
 */
export type FreeBot = {
    id: string;
    name: string;
    creator: string;
    repository: string;
    sourceUrl: string;
    rawUrl: string;
    market: string;
    contract: string;
    symbol: string;
    description: string;
    sourceStatus: 'source-inspected' | 'source-found-review-pending';
    licenseLabel?: string;
    riskGrade?: 'A' | 'B' | 'C' | 'D';
    demoTestStatus: 'not-tested';
};

export const FEATURED_BOTS: CommunityBot[] = [
    {
        id: 'dollarprinter-original',
        name: 'Dollarprinter Bot — Original',
        creator: 'Deriv Pro (deriv-bots)',
        repository: 'deriv-bots/Deriv-Bots-XML',
        licenseLabel: 'License not identified',
        sourceUrl: 'https://github.com/deriv-bots/Deriv-Bots-XML/blob/main/$DollarprinterbotOrignal$%20(1).xml',
        rawUrl: 'https://github.com/deriv-bots/Deriv-Bots-XML/raw/refs/heads/main/%24DollarprinterbotOrignal%24%20%281%29.xml',
        market: 'Synthetic Indices',
        contract: 'Digits · Over/Under',
        symbol: 'Volatility 100 Index (R_100)',
        description: 'Original community-shared Dollarprinter XML. The repository preview identifies a one-tick R_100 digit Over/Under setup. Full XML review is still pending.',
        sourceStatus: 'source-found-review-pending',
        demoTestStatus: 'not-tested',
    },
    {
        id: 'one-tick-digit-over-2',
        name: '1 Tick Digit Over 2',
        creator: 'DerivBots',
        repository: 'DerivBots/Free-Dbots',
        licenseLabel: 'License not identified',
        sourceUrl: 'https://github.com/DerivBots/Free-Dbots/blob/main/1%20tick%20DIgit%20Over%202.xml',
        rawUrl: 'https://raw.githubusercontent.com/DerivBots/Free-Dbots/main/1%20tick%20DIgit%20Over%202.xml',
        market: 'Volatility Indices',
        contract: 'Digits · Over',
        symbol: 'Volatility 50 Index (R_50)',
        description: 'Original DBot XML. Source inspection confirms a one-tick digit Over/Under strategy with R_50 selected and a Digit Over purchase block.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
    },
    {
        id: 'absolute-deriv-bot',
        name: 'Absolute Deriv Bot',
        creator: 'DerivBots',
        repository: 'DerivBots/Free-Dbots',
        sourceUrl: 'https://github.com/DerivBots/Free-Dbots/blob/main/Absolute%20Deriv%20Bot.xml',
        rawUrl: 'https://raw.githubusercontent.com/DerivBots/Free-Dbots/main/Absolute%20Deriv%20Bot.xml',
        market: 'Volatility Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 25 Index (R_25)',
        description: 'Original DBot XML. Source inspection confirms a Rise/Fall contract configuration on R_25.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
    },
    {
        id: 'digits-analyzer-mg',
        name: 'Digits Analyzer — MG',
        creator: 'Alan Victor (roman-salvatore)',
        repository: 'roman-salvatore/superfree-binary-bot',
        licenseLabel: 'License not identified',
        sourceUrl: 'https://github.com/roman-salvatore/superfree-binary-bot/blob/master/BOT%20-%200003%20-%20Digits%20Analyzer%20-%20MG.xml',
        rawUrl: 'https://raw.githubusercontent.com/roman-salvatore/superfree-binary-bot/master/BOT%20-%200003%20-%20Digits%20Analyzer%20-%20MG.xml',
        market: 'Synthetic Indices',
        contract: 'Digits · Matches/Differs',
        symbol: 'Volatility 100 Index (R_100)',
        description: 'Original community DBot XML. Source inspection confirms a Matches/Differs digit contract and the repository filename identifies its MG strategy variant.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
    },
    {
        id: 'premium-digit-pairing',
        name: 'Premium Digit Pairing',
        creator: 'Saliya99',
        repository: 'Saliya99/Deriv_Bot',
        licenseLabel: 'License not identified',
        sourceUrl: 'https://github.com/Saliya99/Deriv_Bot/blob/main/Premium%20Digit%20Pairing%20.xml',
        rawUrl: 'https://raw.githubusercontent.com/Saliya99/Deriv_Bot/main/Premium%20Digit%20Pairing%20.xml',
        market: 'Synthetic Indices',
        contract: 'Digits · Matches/Differs',
        symbol: 'Volatility 100 Index (R_100)',
        description: 'Original DBot XML. The creator describes checking digit patterns 1 and 3 before purchasing; the XML configures a Matches/Differs digit contract.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
    },
    {
        id: 'orstac-candlestick-v2',
        name: 'Candlestick v2',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/Candlestick%20v2.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/Candlestick%20v2.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 10 Index (R_10)',
        description: 'Original XML, hand-audited: candle patterns with EMA/RSI filters, Soros-style stake increase after wins, session loss and profit stops.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'B',
    },
    {
        id: 'orstac-safe-profit-pro',
        name: 'Safe Profit Pro',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/safe%20profit%20pro.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/safe%20profit%20pro.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 100 Index (R_100)',
        description: 'Original XML, hand-audited: EMA/RSI/MACD confluence, capped martingale step table, session loss limit and profit target.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'C',
    },
    {
        id: 'orstac-rise-fall-consistent',
        name: 'Rise-Fall — Consistent — Trends',
        creator: 'ORSTAC collection',
        repository: 'alanvito1/ORSTAC',
        sourceUrl: 'https://github.com/alanvito1/ORSTAC/blob/master/champions/Rise-Fall%20-%20Consistent%20-%20Trends.xml',
        rawUrl: 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/champions/Rise-Fall%20-%20Consistent%20-%20Trends.xml',
        market: 'Synthetic Indices',
        contract: 'Rise/Fall',
        symbol: 'Volatility 50 Index (R_50)',
        description: 'Original XML, hand-audited: approximately 2.07x stake escalation after losses and no session loss limit. High-risk progression.',
        sourceStatus: 'source-inspected',
        demoTestStatus: 'not-tested',
        licenseLabel: 'MIT',
        riskGrade: 'D',
    },
];

export const ORSTAC_INDEX_URL = 'https://raw.githubusercontent.com/alanvito1/ORSTAC/master/docs/ROBOTS_INDEX.md';
