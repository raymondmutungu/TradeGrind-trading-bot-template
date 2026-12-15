import { useEffect, useMemo, useRef, useState } from 'react';

declare global {
    interface Window {
        TickHub?: { start: () => void; on: (event: string, callback: (value: any) => void) => void; markets: Map<string, any>; status: { ok: boolean; text: string } };
        ScannerLogic?: { scan: (markets: Iterable<any>, windowN: number) => { list: any[]; scanned: number }; RULES: Array<{ id: string; label: string }> };
    }
}

const ENGINE_SCRIPTS = ['/tradegrind-engines/scanner-logic.js', '/tradegrind-engines/tick-hub.js'];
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

type Message = { role: 'assistant' | 'user'; text: string };
const EntryScanner = () => {
    const [open, setOpen] = useState(true);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState('');
    const [windowN, setWindowN] = useState(1000);
    const [filter, setFilter] = useState('ALL');
    const [signals, setSignals] = useState<any[]>([]);
    const [scanned, setScanned] = useState(0);
    const [feedStatus, setFeedStatus] = useState('Connecting to live tick feed…');
    const [input, setInput] = useState('');
    const [sound, setSound] = useState(true);
    const windowRef = useRef(windowN);
    const filterRef = useRef(filter);
    const soundRef = useRef(sound);
    windowRef.current = windowN;
    filterRef.current = filter;
    soundRef.current = sound;
    const [messages, setMessages] = useState<Message[]>([
        { role: 'assistant', text: 'Entry Scanner is ready. Ask me to scan, choose a tick window, or filter a rule such as Over 3 or Under 7. I only report conditions calculated from the live Volatility tick feed.' },
    ]);

    useEffect(() => {
        let active = true;
        let timer: ReturnType<typeof setInterval> | undefined;
        let previous = new Set<string>();
        const start = async () => {
            try {
                for (const src of ENGINE_SCRIPTS) await loadScript(src);
                if (!active || !window.TickHub || !window.ScannerLogic) return;
                window.TickHub.on('status', status => { if (active) setFeedStatus(status.text); });
                window.TickHub.start();
                const update = () => {
                    const hub = window.TickHub;
                    const logic = window.ScannerLogic;
                    if (!hub || !logic) return;
                    const result = logic.scan([...hub.markets.values()].filter(m => m.vol), windowRef.current);
                    const next = result.list.filter(item => filterRef.current === 'ALL' || item.rule.id === filterRef.current).map(item => ({ ...item, lastDigit: hub.markets.get(item.symbol)?.last }));
                    const keys = new Set(next.map(item => item.key));
                    const newlyQualified = next.filter(item => !previous.has(item.key));
                    if (soundRef.current && previous.size && newlyQualified.length) {
                        try {
                            const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
                            const audio = new AudioCtor();
                            const oscillator = audio.createOscillator();
                            const gain = audio.createGain();
                            oscillator.frequency.value = 880;
                            gain.gain.value = 0.055;
                            oscillator.connect(gain);
                            gain.connect(audio.destination);
                            oscillator.start();
                            oscillator.stop(audio.currentTime + 0.16);
                            oscillator.onended = () => audio.close();
                        } catch (_) { /* sound is optional */ }
                    }
                    previous = keys;
                    setSignals(next);
                    setScanned(result.scanned);
                    setFeedStatus(hub.status.text);
                };
                update();
                timer = setInterval(update, 1500);
                if (active) setLoaded(true);
            } catch (e) {
                if (active) setError(e instanceof Error ? e.message : 'Entry Scanner could not load.');
            }
        };
        start();
        return () => { active = false; if (timer) clearInterval(timer); };
    }, []);

    const ruleOptions = useMemo(() => window.ScannerLogic?.RULES || [], [loaded]);
    const submit = () => {
        const command = input.trim();
        if (!command) return;
        setInput('');
        setMessages(current => [...current, { role: 'user', text: command }]);
        const lower = command.toLowerCase();
        let reply = 'I can scan the live Volatility markets, change the tick window (100, 500 or 1,000), filter an original Over/Under rule, or explain why a market qualifies. I only use live feed data and never place trades.';
        const windowMatch = lower.match(/(?:last|window|ticks?)[^0-9]*(1000|1,000|500|100)/);
        if (windowMatch) {
            const n = Number(windowMatch[1].replace(',', ''));
            setWindowN(n);
            reply = `Tick window set to ${n.toLocaleString()} ticks. I’m recalculating from the live feed.`;
        }
        const rule = (window.ScannerLogic?.RULES || []).find(item => lower.includes(item.label.toLowerCase()));
        if (rule) {
            setFilter(rule.id);
            reply = `Filter set to ${rule.label}. Only qualifying markets for this original rule will be shown.`;
        } else if (/all rules|everything|all signals|clear filter/.test(lower)) {
            setFilter('ALL');
            reply = 'Showing all original Over/Under rules again.';
        } else if (/scan|status|signal|market|qualif/.test(lower)) {
            reply = `Live scan status: ${scanned} Volatility markets are currently available to evaluate, with ${signals.length} qualifying result(s) under the current filter. ${feedStatus}`;
        }
        setMessages(current => [...current, { role: 'assistant', text: reply }]);
    };

    return (
        <section style={{ minHeight: '34rem', padding: '24px', color: 'var(--text-general)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '22px' }}>TradeGrind Entry Scanner</h2>
            <p style={{ margin: '0 0 18px', color: 'var(--text-less-prominent)', maxWidth: '760px' }}>
                Interactive live-market scanner. It uses the original Volatility Over/Under rules and shared tick history. Signals only — no automated purchases.
            </p>
            {error && <p role="alert" style={{ color: 'var(--status-danger)' }}>{error}</p>}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
                <span style={{ color: 'var(--text-less-prominent)', fontSize: '12px' }}>FEED: {feedStatus}</span>
                <span style={{ color: '#00d68f', fontSize: '12px' }}>{scanned} markets · {signals.length} signals</span>
                <label style={{ fontSize: '12px' }}>Window
                    <select value={windowN} onChange={e => setWindowN(Number(e.target.value))} style={{ marginLeft: 6, padding: 6 }}>
                        <option value={100}>100 ticks</option><option value={500}>500 ticks</option><option value={1000}>1,000 ticks</option>
                    </select>
                </label>
                <label style={{ fontSize: '12px' }}>Rule
                    <select value={filter} onChange={e => setFilter(e.target.value)} style={{ marginLeft: 6, padding: 6 }}>
                        <option value="ALL">All rules</option>
                        {ruleOptions.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                    </select>
                </label>
                <label style={{ fontSize: '12px' }}><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Sound alerts</label>
            </div>
            <style>{'@keyframes tgSignalPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.72)}} @keyframes tgSignalGlow{0%,100%{box-shadow:0 0 0 rgba(0,214,143,0)}50%{box-shadow:0 0 16px rgba(0,214,143,.16)}}'}</style>\n            <style>{'@keyframes tgSignalPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.72)}} @keyframes tgSignalGlow{0%,100%{box-shadow:0 0 0 rgba(0,214,143,0)}50%{box-shadow:0 0 16px rgba(0,214,143,.16)}}'}</style>\n            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 10 }}>
                {signals.map(item => (
                    <article key={item.key} style={{ padding: 13, borderRadius: 10, border: '1px solid rgba(0,214,143,.35)', background: 'rgba(0,214,143,.06)', animation: 'tgSignalGlow 2.4s infinite' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong>{item.name}</strong><span style={{ color: '#00d68f', fontWeight: 700 }}>{item.rule.label}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 8, fontSize: 11, color: '#00d68f' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#00d68f', display: 'inline-block', animation: 'tgSignalPulse 1.2s infinite' }} />
                            LIVE QUALIFICATION
                            <span style={{ marginLeft: 'auto', color: 'var(--text-less-prominent)' }}>Last digit: {item.lastDigit ?? '—'}</span>
                        </div>
                        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-less-prominent)' }}>
                            {item.pct.map((p: any) => <span key={p.digit} style={{ marginRight: 10 }}> {p.digit}: {p.pct.toFixed(1)}%</span>)}
                        </div>
                    </article>
                ))}
                {loaded && scanned > 0 && signals.length === 0 && <p style={{ color: 'var(--text-less-prominent)' }}>No markets qualify under the current rule and tick window. Scanning continues live.</p>}
                {!loaded && !error && <p>Loading original scanner rules and live feed…</p>}
            </div>
            <aside style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 80, width: open ? 'min(360px,calc(100vw - 28px))' : 'auto', border: '1px solid #087fa9', borderRadius: 14, background: '#071b2b', color: '#e4f2fa', boxShadow: '0 12px 38px #0008', overflow: 'hidden' }}>
                <button type="button" onClick={() => setOpen(v => !v)} style={{ width: '100%', padding: '12px 14px', border: 0, background: '#0b2b40', color: 'white', textAlign: 'left', cursor: 'pointer', fontWeight: 700 }}>
                    <span style={{ color: '#00e59a' }}>●</span> ENTRY SCANNER ASSISTANT <span style={{ float: 'right' }}>{open ? '−' : '+'}</span>
                </button>
                {open && <>
                    <div aria-live="polite" style={{ padding: 12, height: 210, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {messages.map((message, index) => <div key={index} style={{ alignSelf: message.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '92%', background: message.role === 'user' ? '#12415b' : '#102b3e', borderRadius: 9, padding: '8px 10px', fontSize: 12, lineHeight: 1.45 }}>{message.text}</div>)}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, padding: '0 10px 9px' }}>
                        {['Scan all', 'Over 3', 'Under 7', '500 ticks', 'Explain rule'].map(command => <button key={command} type='button' onClick={() => {
                            const lower = command.toLowerCase();
                            if (lower.includes('500')) { setWindowN(500); setMessages(current => [...current, { role: 'user', text: command }, { role: 'assistant', text: 'Tick window set to 500 ticks. Recalculating from live feed.' }]); }
                            else if (lower.includes('over 3') || lower.includes('under 7')) { const rule = (window.ScannerLogic?.RULES || []).find(item => lower.includes(item.label.toLowerCase())); if (rule) { setFilter(rule.id); setMessages(current => [...current, { role: 'user', text: command }, { role: 'assistant', text: 'Filter applied: ' + rule.label + '.' }]); } }
                            else if (lower.includes('explain')) { setMessages(current => [...current, { role: 'user', text: command }, { role: 'assistant', text: 'The original rule requires listed digits to be below 10%; at most one may be exactly 10%. Any listed digit above 10%, or more than one at 10%, disqualifies the market.' }]); }
                            else { setFilter('ALL'); setMessages(current => [...current, { role: 'user', text: command }, { role: 'assistant', text: 'Showing all qualifying original Over/Under rules from the live feed.' }]); }
                        }} style={{ border: '1px solid #28536b', borderRadius: 20, padding: '5px 8px', background: '#0c2638', color: '#cde8f5', fontSize: 10, cursor: 'pointer' }}>{command}</button>)}
                    </div>
                    <form onSubmit={e => { e.preventDefault(); submit(); }} style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid #17425a' }}>
                        <input value={input} onChange={e => setInput(e.target.value)} placeholder="e.g. Scan Over 3 using 500 ticks" aria-label="Scanner instruction" style={{ minWidth: 0, flex: 1, padding: 9, borderRadius: 7, border: '1px solid #28536b', background: '#061522', color: 'white' }} />
                        <button type="submit" style={{ padding: '8px 12px', borderRadius: 7, border: 0, background: '#00c98a', color: '#00291d', fontWeight: 700 }}>Run</button>
                    </form>
                </>}
            </aside>
        </section>
    );
};

export default EntryScanner;
