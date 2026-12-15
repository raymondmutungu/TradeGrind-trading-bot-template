import { useEffect, useState } from 'react';
import Text from '@/components/shared_ui/text';
import { useApiBase } from '@/hooks/useApiBase';

const ENGINE_SCRIPTS = [
    '/tradegrind-engines/scanner-logic.js',
    '/tradegrind-engines/tick-hub.js',
    '/tradegrind-engines/vol-scanner.js',
];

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

const VolatilityScanner = () => {
    const { isAuthorized } = useApiBase();
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        const start = async () => {
            try {
                for (const src of ENGINE_SCRIPTS) await loadScript(src);
                if (active) setLoaded(true);
            } catch (e) {
                if (active) setError(e instanceof Error ? e.message : 'The scanner engine could not be loaded.');
            }
        };
        start();
        return () => { active = false; };
    }, []);

    return (
        <section style={{ minHeight: '32rem', padding: '2.4rem' }}>
            <Text as='h2' size='xl' weight='bold'>TradeGrind Volatility Scanner</Text>
            <Text as='p' size='s' color='less-prominent'>
                Original Prince Gila scanner rules. It scans Volatility and Volatility (1s) markets only,
                using the selected 100, 500 or 1,000 tick window. This scanner reports qualifying conditions
                and never places trades.
            </Text>
            {!isAuthorized && (
                <Text as='p' size='s' color='less-prominent'>
                    Sign in to Deriv to use the live market feed. The scanner uses the original public Deriv tick connection.
                </Text>
            )}
            {!loaded && !error && <Text as='p' size='s'>Loading original scanner engine…</Text>}
            {error && <Text as='p' color='danger' size='s'>{error}</Text>}
        </section>
    );
};

export default VolatilityScanner;
