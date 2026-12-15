import { useMemo, useState } from 'react';
import Text from '@/components/shared_ui/text';
import { DBOT_TABS } from '@/constants/bot-contents';
import { COMMUNITY_BOTS, CommunityBot } from './catalog';
import './free-bots.scss';

type FreeBotsProps = {
    handleTabChange: (tabIndex: number) => void;
};

const FreeBots = ({ handleTabChange }: FreeBotsProps) => {
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [loadingId, setLoadingId] = useState('');
    const [message, setMessage] = useState('');

    const visibleBots = useMemo(() => COMMUNITY_BOTS.filter(bot => {
        const matchesFilter = filter === 'all'
            || (filter === 'digits' && bot.contract.toLowerCase().includes('digits'))
            || (filter === 'rise-fall' && bot.contract.toLowerCase().includes('rise/fall'));
        const term = search.trim().toLowerCase();
        const matchesSearch = !term || [bot.name, bot.creator, bot.repository, bot.contract, bot.symbol]
            .some(value => value.toLowerCase().includes(term));
        return matchesFilter && matchesSearch;
    }), [filter, search]);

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

    const loadBot = async (bot: CommunityBot) => {
        setLoadingId(bot.id);
        setMessage(`Fetching the original XML for "${bot.name}" from ${bot.repository}…`);
        try {
            const response = await fetch(bot.rawUrl, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Original GitHub file returned HTTP ${response.status}.`);
            const xmlText = await response.text();
            const parsed = new DOMParser().parseFromString(xmlText.replace(/^\\uFEFF/, ''), 'text/xml');
            if (parsed.querySelector('parsererror') || parsed.documentElement?.tagName.toLowerCase() !== 'xml') {
                throw new Error('The source did not return a valid DBot XML workspace.');
            }
            if (!parsed.querySelector('block[type="trade"]')) {
                throw new Error('This XML does not contain a Deriv DBot trade workspace.');
            }

            const blocklyBeforeSwitch = (window as any).Blockly || (globalThis as any).Blockly;
            const workspaceBeforeSwitch = blocklyBeforeSwitch?.derivWorkspace;
            const existingBlocks = workspaceBeforeSwitch?.getAllBlocks?.(false)?.length || 0;
            if (existingBlocks && !window.confirm('Loading this community bot will replace the current Bot Builder workspace. Save your current bot first if you need it. Continue?')) {
                setMessage('Import cancelled. Your current Bot Builder workspace was not changed.');
                return;
            }

            // Activate the real DBot builder first; some DBot builds initialize Blockly lazily on tab activation.
            handleTabChange(DBOT_TABS.BOT_BUILDER);
            const active = await waitForWorkspace();
            const xmlApi = active.blockly?.Xml || blocklyBeforeSwitch?.Xml;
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
                    <Text as='h1' size='xl' weight='bold'>Community Free Bots</Text>
                    <Text as='p' size='s' color='less-prominent'>
                        Original Deriv DBot XML shared by independent bot creators and mentors. Load the creator's file into the existing Bot Builder.
                    </Text>
                </div>
                <div className='free-bots__count'>{COMMUNITY_BOTS.length} sourced bots</div>
            </header>

            <div className='free-bots__notice'>
                <strong>Important:</strong> These are community strategies, not TradeGrind-created bots or verified profit systems.
                Inspect the blocks, stake progression and stop conditions. Test on Demo before considering any real account.
            </div>

            <div className='free-bots__tools'>
                <input
                    aria-label='Search community bots'
                    placeholder='Search bot, creator, contract or market…'
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />
                <div className='free-bots__filters' role='group' aria-label='Filter bots'>
                    <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All bots</button>
                    <button className={filter === 'digits' ? 'active' : ''} onClick={() => setFilter('digits')}>Digit bots</button>
                    <button className={filter === 'rise-fall' ? 'active' : ''} onClick={() => setFilter('rise-fall')}>Rise/Fall</button>
                </div>
            </div>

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
                        <p className='free-bots__creator'>By {bot.creator}</p>
                        <p className='free-bots__description'>{bot.description}</p>
                        <dl>
                            <div><dt>Market</dt><dd>{bot.market}</dd></div>
                            <div><dt>Configured symbol</dt><dd>{bot.symbol}</dd></div>
                            <div><dt>Demo test</dt><dd>Not tested yet</dd></div>
                        </dl>
                        <div className='free-bots__actions'>
                            <button
                                className='primary'
                                disabled={loadingId !== '' && loadingId !== bot.id}
                                onClick={() => loadBot(bot)}
                            >
                                {loadingId === bot.id ? 'Loading original XML…' : 'Load in Bot Builder'}
                            </button>
                            <a href={bot.sourceUrl} target='_blank' rel='noreferrer'>Creator's source</a>
                        </div>
                    </article>
                ))}
                {!visibleBots.length && <div className='free-bots__empty'>No community bots match that search.</div>}
            </section>
        </main>
    );
};

export default FreeBots;
