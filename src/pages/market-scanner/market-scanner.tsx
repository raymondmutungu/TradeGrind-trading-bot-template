import { useEffect, useMemo, useState } from 'react';
import { api_base } from '@/external/bot-skeleton/services/api/api-base';
import { CONNECTION_STATUS } from '@/external/bot-skeleton/services/api/observables/connection-status-stream';
import { useApiBase } from '@/hooks/useApiBase';
import Text from '@/components/shared_ui/text';
import { Localize, localize } from '@deriv-com/translations';
import './market-scanner.scss';

type TSymbol = {
    symbol: string;
    display_name: string;
    exchange_is_open?: boolean;
};

type TQuote = {
    symbol: string;
    display_name: string;
    quote: number;
    previous?: number;
    epoch: number;
};

const MarketScanner = () => {
    const { isAuthorized, connectionStatus } = useApiBase();
    const [quotes, setQuotes] = useState<Record<string, TQuote>>({});
    const [symbols, setSymbols] = useState<TSymbol[]>([]);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isAuthorized || !api_base.api) {
            setSymbols([]);
            setQuotes({});
            return;
        }

        const available = (api_base.active_symbols || [])
            .filter((item: TSymbol & { market?: string; is_trading_suspended?: boolean }) =>
                (item.market === 'synthetic_index' || item.symbol?.startsWith('R_') || item.symbol?.startsWith('1HZ')) && item.symbol && !item.is_trading_suspended
            )
            .slice(0, 6)
            .map((item: TSymbol) => ({
                symbol: item.symbol,
                display_name: item.display_name || item.symbol,
                exchange_is_open: item.exchange_is_open,
            }));

        setSymbols(available);
        setError('');
        if (!available.length) {
            setError(localize('No synthetic indices are currently available from your Deriv connection.'));
            return;
        }

        let active = true;
        const subscriptionIds: string[] = [];
        const messageSubscription = api_base.api.onMessage().subscribe(({ data }: { data: any }) => {
            if (!active || data?.msg_type !== 'tick' || !data.tick) return;
            const { symbol, quote, epoch } = data.tick;
            setQuotes(previous => ({
                ...previous,
                [symbol]: {
                    symbol,
                    display_name: available.find(item => item.symbol === symbol)?.display_name || symbol,
                    quote: Number(quote),
                    previous: previous[symbol]?.quote,
                    epoch: Number(epoch),
                },
            }));
        });

        Promise.all(
            available.map(async item => {
                try {
                    const response = await api_base.api.send({ ticks: item.symbol, subscribe: 1 });
                    if (response?.subscription?.id) subscriptionIds.push(response.subscription.id);
                    if (response?.error) throw new Error(response.error.message || 'Tick subscription failed');
                } catch (subscriptionError) {
                    if (active) setError(localize('Some market feeds could not be started. Check your connection and try again.'));
                }
            })
        );

        return () => {
            active = false;
            messageSubscription.unsubscribe();
            subscriptionIds.forEach(id => api_base.api?.forget(id));
        };
    }, [isAuthorized, connectionStatus]);

    const sortedQuotes = useMemo(() => symbols.map(item => quotes[item.symbol]).filter(Boolean), [symbols, quotes]);

    if (!isAuthorized) {
        return (
            <section className='tradegrind-scanner'>
                <div className='tradegrind-scanner__heading'>
                    <span className='tradegrind-scanner__eyebrow'>TRADEGRIND INTELLIGENCE</span>
                    <Text as='h2' size='xl' weight='bold'><Localize i18n_default_text='Market Scanner' /></Text>
                    <Text as='p' size='s'><Localize i18n_default_text='Connect your Deriv account to view live synthetic market prices.' /></Text>
                </div>
            </section>
        );
    }

    return (
        <section className='tradegrind-scanner'>
            <div className='tradegrind-scanner__heading'>
                <span className='tradegrind-scanner__eyebrow'>TRADEGRIND INTELLIGENCE</span>
                <Text as='h2' size='xl' weight='bold'><Localize i18n_default_text='Market Scanner' /></Text>
                <Text as='p' size='s'><Localize i18n_default_text='Live synthetic index prices from your Deriv connection. This view reports market data, not trade signals.' /></Text>
                <div className='tradegrind-scanner__status'><span /> {connectionStatus === CONNECTION_STATUS.OPENED ? localize('Live feed connected') : localize('Connecting to market feed')}</div>
            </div>
            {error && <div className='tradegrind-scanner__notice'>{error}</div>}
            <div className='tradegrind-scanner__grid'>
                {symbols.map(item => {
                    const quote = quotes[item.symbol];
                    const direction = quote?.previous === undefined ? 'steady' : quote.quote > quote.previous ? 'up' : quote.quote < quote.previous ? 'down' : 'steady';
                    const lastDigit = quote ? String(quote.quote).replace('.', '').slice(-1) : '—';
                    return (
                        <article className='tradegrind-scanner__card' key={item.symbol}>
                            <div className='tradegrind-scanner__card-top'>
                                <div>
                                    <strong>{item.display_name}</strong>
                                    <small>{item.symbol}</small>
                                </div>
                                <span className={'tradegrind-scanner__direction tradegrind-scanner__direction--' + direction}>
                                    {direction === 'up' ? '↑' : direction === 'down' ? '↓' : '–'}
                                </span>
                            </div>
                            <div className='tradegrind-scanner__price'>{quote ? quote.quote.toLocaleString(undefined, { maximumFractionDigits: 5 }) : 'Waiting for tick…'}</div>
                            <div className='tradegrind-scanner__card-bottom'>
                                <span><Localize i18n_default_text='Last digit' /></span>
                                <b>{lastDigit}</b>
                                <small>{quote ? new Date(quote.epoch * 1000).toLocaleTimeString() : localize('Awaiting data')}</small>
                            </div>
                        </article>
                    );
                })}
            </div>
            {!symbols.length && !error && <div className='tradegrind-scanner__empty'>{localize('Loading available synthetic markets…')}</div>}
            <p className='tradegrind-scanner__disclaimer'><Localize i18n_default_text='Market prices update from Deriv tick data. No prediction or entry recommendation is generated in this version.' /></p>
        </section>
    );
};

export default MarketScanner;
