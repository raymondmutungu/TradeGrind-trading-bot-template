import { useEffect, useMemo, useState } from 'react';
import Text from '@/components/shared_ui/text';
import { DBOT_TABS } from '@/constants/bot-contents';
import { FEATURED_BOTS, FreeBot, ORSTAC_INDEX_URL } from './catalog';
import { fetchExternalGitHubBots, parseOrstacIndex } from './github-sources';
import './free-bots.scss';

type FreeBotsProps = {
    handleTabChange: (tabIndex: number) => void;
};

const FreeBots = ({ handleTabChange }: FreeBotsProps) => {
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [loadingId, setLoadingId] = useState('');
    const [message, setMessage] = useState('');
    const [indexBots, setIndexBots] = useState<FreeBot[]>([]);
    const [indexLoading, setIndexLoading] = useState(true);
    const [indexError, setIndexError] = useState('');
    const [page, setPage] = useState(1);

    useEffect(() => {
        let cancelled = false;
        const orstacRequest = fetch(ORSTAC_INDEX_URL, { cache: 'no-store' })
            .then(response => {
                if (!response.ok) throw new Error('ORSTAC index returned HTTP ' + response.status + '.');
                return response.text();
            })
            .then(parseOrstacIndex)
            .catch(error => {
                if (!cancelled) setIndexError(error instanceof Error ? error.message : 'ORSTAC index unavailable.');
                return [];
            });
        const otherRepositoriesRequest = fetchExternalGitHubBots().catch(error => {
            if (!cancelled) setIndexError(error instanceof Error ? error.message : 'Additional GitHub repositories unavailable.');
            return [];
        });

        Promise.all([orstacRequest, otherRepositoriesRequest]).then(([orstacBots, externalBots]) => {
            if (cancelled) return;
            const unique = new Map<string, FreeBot>();
            [...orstacBots, ...externalBots].forEach(bot => unique.set(bot.id, bot));
            setIndexBots(Array.from(unique.values()));
            setIndexLoading(false);
        });
        return () => { cancelled = true; };
    }, []);

    const allBots = useMemo(() => [...FEATURED_BOTS, ...indexBots], [indexBots]);
    const filteredBots = useMemo(() => allBots.filter(bot => {
        const matchesFilter = filter === 'all'
            || (filter === 'digits' && bot.contract.toLowerCase().includes('digits'))
            || (filter === 'rise-fall' && bot.contract.toLowerCase().includes('rise/fall'));
        const term = search.trim().toLowerCase();
        const matchesSearch = !term || [bot.name, bot.creator, bot.repository, bot.contract, bot.symbol]
            .some(value => value.toLowerCase().includes(term));
        return matchesFilter && matchesSearch;
    }), [allBots, filter, search]);
    const pageSize = 24;
    const totalPages = Math.max(1, Math.ceil(filteredBots.length / pageSize));
    const visibleBots = filteredBots.slice((page - 1) * pageSize, page * pageSize);

    const waitForWorkspace = async (timeoutMs = 8000): Promise<{ blockly: any; workspace: any }> => {
        const started = Date.now();
        while (Date.now() - started < timeoutMs) {
            const blockly = (window as any).Blockly || (globalThis as any).Blockly;
            const workspace = blockly?.derivWorkspace;
            if (workspace && !workspace.isDisposed?.()) return { blockly, workspace };
            await new Promise(resolve => window.setTimeout(resolve, 150));
        }
        throw new Error('Bot Builder did not finish initializing. Open Bot Builder manually and try loading this bot again.');
    };

    const loadBot = async (bot: FreeBot) => {
        setLoadingId(bot.id);
        setMessage(`Fetching the original XML for "${bot.name}" from ${bot.repository}…`);
        try {
            const response = await fetch(bot.rawUrl, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Original GitHub file returned HTTP ${response.status}.`);
            const xmlText = await response.text();
            const parsed = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ''), 'text/xml');
            if (parsed.querySelector('parsererror') || parsed.documentElement?.tagName.toLowerCase() !== 'xml') {
                throw new Error('The source did not return a valid DBot XML workspace.');
            }
            if (!parsed.querySelector('block')) {
                throw new Error('This XML does not contain a Deriv DBot trade workspace.');
            }

            const readField = (name: string) => parsed.querySelector('field[name="' + name + '"]')?.textContent?.trim() || '';
            const sourceMarket = readField('MARKET_LIST').toLowerCase();
            const sourceSymbol = readField('SYMBOL_LIST').toUpperCase();
            const sourceContract = readField('TRADETYPECAT_LIST').toLowerCase();
            if (/forex|stock|equity|commodity|crypto/.test(sourceMarket) || /^FRX/.test(sourceSymbol) || /^[A-Z]{6}$/.test(sourceSymbol)) {
                throw new Error('This original bot is configured for a forex, stock or other non-synthetic market. TradeGrind Free Bots is limited to Deriv binary bots for synthetic indices.');
            }
            if (sourceContract.includes('multiplier')) {
                throw new Error('This source is a multipliers bot, not a binary-options DBot strategy, so it cannot be loaded in this Free Bots workspace.');
            }

            const blocklyBeforeSwitch = (window as any).Blockly || (globalThis as any).Blockly;
            const workspaceBeforeSwitch = blocklyBeforeSwitch?.derivWorkspace;
            const existingBlocks = workspaceBeforeSwitch?.getAllBlocks?.(false)?.length || 0;
            if (existingBlocks && !window.confirm('Loading this original bot will replace the current Bot Builder workspace. Save your current bot first if you need it. Continue?')) {
                setMessage('Import cancelled. Your current Bot Builder workspace was not changed.');
                return;
            }

            // Activate the real DBot builder first; some DBot builds initialize Blockly lazily on tab activation.
            handleTabChange(DBOT_TABS.BOT_BUILDER);
            const active = await waitForWorkspace();
            const xmlApi = active.blockly?.Xml || active.blockly?.utils?.xml || blocklyBeforeSwitch?.Xml;
            const xmlDom = parsed.documentElement;
            if (typeof xmlApi?.clearWorkspaceAndLoadFromXml === 'function') {
                xmlApi.clearWorkspaceAndLoadFromXml(xmlDom, active.workspace);
            } else if (typeof xmlApi?.domToWorkspace === 'function') {
                active.workspace.clear();
                xmlApi.domToWorkspace(xmlDom, active.workspace);
            } else {
                throw new Error('This DBot version does not expose a supported XML import method.');
            }

            active.workspace.render?.();
            active.workspace.resizeContents?.();
            window.dispatchEvent(new Event('resize'));
            setMessage(`Loaded the original "${bot.name}" XML into Bot Builder. Review its stake progression, loss recovery, stop conditions and contract settings before running. Demo-test only first.`);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to load this original bot.');
        } finally {
            setLoadingId('');
        }
    };

    return (
        <main className='free-bots'>
            <header className='free-bots__header'>
                <div>
                    <Text as='h1' size='xl' weight='bold'>Free Bots</Text>
                    <Text as='p' size='s' color='less-prominent'>
                        Original Deriv DBot XML shared by bot developers and mentors. Load the untouched strategy into the existing Bot Builder.
                    </Text>
                </div>
                <div className='free-bots__count'>{indexLoading ? 'Loading GitHub library…' : (FEATURED_BOTS.length + indexBots.length).toLocaleString() + ' available bots'}</div>
            </header>

            <div className='free-bots__notice'>
                <strong>Important:</strong> These are original strategies from their listed GitHub sources, not TradeGrind-created bots or verified profit systems.
                Inspect the blocks, stake progression and stop conditions. Test on Demo before considering any real account.
            </div>

            <div className='free-bots__tools'>
                <input
                    aria-label='Search free bots'
                    placeholder='Search bot name or source…'
                    value={search}
                    onChange={event => { setSearch(event.target.value); setPage(1); }}
                />
                <div className='free-bots__filters' role='group' aria-label='Filter bots'>
                    <button className={filter === 'all' ? 'active' : ''} onClick={() => { setFilter('all'); setPage(1); }}>All bots</button>
                    <button className={filter === 'digits' ? 'active' : ''} onClick={() => { setFilter('digits'); setPage(1); }}>Digit bots</button>
                    <button className={filter === 'rise-fall' ? 'active' : ''} onClick={() => { setFilter('rise-fall'); setPage(1); }}>Rise/Fall</button>
                </div>
            </div>

            {indexError && <div className='free-bots__message' role='status'>The additional GitHub bot library could not be loaded: {indexError}</div>}
            {message && <div className='free-bots__message' role='status'>{message}</div>}

            <section className='free-bots__grid'>
                {visibleBots.map(bot => (
                    <article className='free-bots__card' key={bot.id}>
                        <div className='free-bots__card-top'>
                            <span className='free-bots__tag'>{bot.contract}</span>
                            <span className={bot.sourceStatus === 'source-inspected' ? 'free-bots__status' : 'free-bots__status pending'}>
                                {bot.sourceStatus === 'source-inspected' ? 'Source inspected' : 'Review pending'}
                            </span>
                        </div>
                        <h2>{bot.name}</h2>
                        <p className='free-bots__creator'>Source: {bot.repository}</p>
                        <p className='free-bots__description'>{bot.description}</p>
                        <dl>
                            <div><dt>Market</dt><dd>{bot.market}</dd></div>
                            <div><dt>Configured symbol</dt><dd>{bot.symbol}</dd></div>
                            <div><dt>License</dt><dd>{bot.licenseLabel || 'See source repository'}</dd></div>
                            <div><dt>Demo test</dt><dd>Not tested yet</dd></div>
                            {bot.riskGrade && <div><dt>ORSTAC risk grade</dt><dd>{bot.riskGrade}</dd></div>}
                        </dl>
                        <div className='free-bots__actions'>
                            <button
                                className='primary'
                                disabled={loadingId !== '' && loadingId !== bot.id}
                                onClick={() => loadBot(bot)}
                            >
                                {loadingId === bot.id ? 'Loading original XML…' : 'Load Bot'}
                            </button>
                            <a href={bot.sourceUrl} target='_blank' rel='noreferrer'>Original GitHub file</a>
                        </div>
                    </article>
                ))}
                {!visibleBots.length && <div className='free-bots__empty'>No bots match that search.</div>}
            </section>
            <div className='free-bots__pagination'>
                <span>Showing {filteredBots.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredBots.length)} of {filteredBots.length.toLocaleString()}</span>
                <div>
                    <button disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
                    <span>Page {page} / {totalPages}</span>
                    <button disabled={page >= totalPages} onClick={() => setPage(value => Math.min(totalPages, value + 1))}>Next</button>
                </div>
            </div>
        </main>
    );
};

export default FreeBots;
