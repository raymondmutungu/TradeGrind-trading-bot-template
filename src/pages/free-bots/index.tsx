import { useEffect, useMemo, useRef, useState } from 'react';
import Text from '@/components/shared_ui/text';
import { DBOT_TABS } from '@/constants/bot-contents';
import { save_types } from '@/external/bot-skeleton/constants/save-type';
import { load as loadDbotXml } from '@/external/bot-skeleton/scratch/utils';
import BlockConversion from '@/external/bot-skeleton/scratch/backward-compatibility';
import { FEATURED_BOTS, FreeBot, ORSTAC_TREE_URL } from './catalog';
import { parseOrstacTree } from './github-sources';
import { EXTERNAL_GITHUB_BOTS } from './external-manifest';
import './free-bots.scss';

type FreeBotsProps = {
    handleTabChange: (tabIndex: number) => void;
};

const botXmlCache = new Map<string, Promise<string>>();
const preparedBotXmlCache = new Map<string, string>();

const fetchOriginalBotXml = (url: string): Promise<string> => {
    const cached = botXmlCache.get(url);
    if (cached) return cached;
    const request = fetch(url)
        .then(response => {
            if (!response.ok) throw new Error('Original GitHub file returned HTTP ' + response.status + '.');
            return response.text();
        })
        .catch(error => {
            botXmlCache.delete(url);
            throw error;
        });
    botXmlCache.set(url, request);
    return request;
};

const FreeBots = ({ handleTabChange }: FreeBotsProps) => {
    const [search, setSearch] = useState('');
    const [loadingId, setLoadingId] = useState('');
    const [message, setMessage] = useState('');
    const [indexBots, setIndexBots] = useState<FreeBot[]>([]);
    const [indexLoading, setIndexLoading] = useState(true);
    const [indexError, setIndexError] = useState('');
    const [visibleCount, setVisibleCount] = useState(24);
    const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
    const [pendingImport, setPendingImport] = useState<{ bot: FreeBot; xmlText: string } | null>(null);

    useEffect(() => {
        let cancelled = false;
        const orstacRequest = fetch(ORSTAC_TREE_URL, { cache: 'no-store' })
            .then(response => {
                if (!response.ok) throw new Error('ORSTAC index returned HTTP ' + response.status + '.');
                return response.json();
            })
            .then(parseOrstacTree)
            .catch(error => {
                if (!cancelled) setIndexError(error instanceof Error ? error.message : 'ORSTAC index unavailable.');
                return [];
            });
        orstacRequest.then(orstacBots => {
            if (cancelled) return;
            const unique = new Map<string, FreeBot>();
            [...orstacBots, ...EXTERNAL_GITHUB_BOTS].forEach(bot => unique.set(bot.id, bot));
            setIndexBots(Array.from(unique.values()));
            setIndexLoading(false);
        });
        return () => { cancelled = true; };
    }, []);

    const allBots = useMemo(() => [...FEATURED_BOTS, ...indexBots], [indexBots]);
    const filteredBots = useMemo(() => allBots.filter(bot => {
        const term = search.trim().toLowerCase();
        const matchesSearch = !term || [bot.name, bot.creator, bot.repository, bot.contract, bot.symbol]
            .some(value => value.toLowerCase().includes(term));
        return matchesSearch;
    }), [allBots, search]);
    const pageSize = 24;
    const visibleBots = filteredBots.slice(0, visibleCount);

    useEffect(() => {
        const sentinel = loadMoreSentinelRef.current;
        if (!sentinel || visibleCount >= filteredBots.length || typeof IntersectionObserver === 'undefined') return;
        const scrollRoot = document.querySelector('.dc-tabs__content--main__tabs');
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setVisibleCount(current => Math.min(current + pageSize, filteredBots.length));
            }
        }, { root: scrollRoot, rootMargin: '600px 0px' });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [visibleCount, filteredBots.length]);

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

    const validateBotXml = (bot: FreeBot, xmlText: string): Element => {
        const parsed = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ''), 'text/xml');
        if (parsed.querySelector('parsererror') || parsed.documentElement?.tagName.toLowerCase() !== 'xml' || !parsed.querySelector('block')) {
            throw new Error('The GitHub file is not a valid Blockly DBot XML workspace.');
        }

        const readField = (name: string) => parsed.querySelector('field[name="' + name + '"]')?.textContent?.trim() || '';
        const sourceMarket = readField('MARKET_LIST').toLowerCase();
        const sourceSymbol = readField('SYMBOL_LIST').toUpperCase();
        const sourceContract = readField('TRADETYPECAT_LIST').toLowerCase();
        const currencyCodes = '(?:AUD|CAD|CHF|CNH|CZK|DKK|EUR|GBP|HKD|HUF|ILS|JPY|MXN|NOK|NZD|PLN|RUB|SEK|SGD|THB|TRY|USD|ZAR)';
        const forexPair = new RegExp('^' + currencyCodes + currencyCodes + String.fromCharCode(36));
        if (/forex|stock|equity|commodity|crypto/.test(sourceMarket) || /^FRX/.test(sourceSymbol) || forexPair.test(sourceSymbol)) {
            throw new Error('This original bot is configured for a forex, stock or other non-synthetic market. TradeGrind Free Bots is limited to Deriv binary bots for synthetic indices.');
        }
        if (sourceContract.includes('multiplier')) {
            throw new Error('This source is a multipliers bot, not a binary-options DBot strategy, so it cannot be loaded in this Free Bots workspace.');
        }
        return parsed.documentElement;
    };

    const prepareCompatibleDbotXml = (blockly: any, xmlText: string): string => {
        const sourceDom = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ''), 'text/xml');
        if (sourceDom.querySelector('parsererror')) throw new Error('The original XML could not be parsed.');

        const sourceTypes = Array.from(sourceDom.querySelectorAll('block[type], shadow[type]'))
            .map(node => node.getAttribute('type') || '')
            .filter(Boolean);
        // Deriv's converter renames legacy block types. Verify the converted output
        // contains every source block's mapped replacement; never exempt a legacy type
        // merely because it is known to the converter.
        const legacyTypeTargets: Record<string, string> = {
            bb: 'bb_statement',
            bba: 'bba_statement',
            ema: 'ema_statement',
            emaa: 'emaa_statement',
            lists_create_with: 'lists_create_with',
            macda: 'macda_statement',
            market: 'trade_definition_tradeoptions',
            rsi: 'rsi_statement',
            rsia: 'rsia_statement',
            sma: 'sma_statement',
            smaa: 'smaa_statement',
            text_join: 'text_join',
            trade: 'trade_definition',
            tradeOptions: 'trade_definition_tradeoptions',
        };

        // Use Deriv's own legacy converter once, before the user's workspace is touched.
        // Passing the converted is_dbot XML to load() prevents a second conversion pass.
        const isAlreadyDbot = sourceDom.documentElement.getAttribute('is_dbot') === 'true';
        // Native DBot XML is already in the current block format. Avoid constructing
        // a second virtual Blockly workspace just to have the converter return it unchanged.
        const convertedDom = isAlreadyDbot
            ? BlockConversion.prototype.updateRenamedFields(sourceDom.documentElement)
            : new BlockConversion().convertStrategy(sourceDom.documentElement, null);
        const realBlockIds = Array.from(convertedDom.querySelectorAll('block[id]')).map(node => node.getAttribute('id') || '');
        const duplicateBlockIds = realBlockIds.filter((id, index) => realBlockIds.indexOf(id) !== index);
        if (duplicateBlockIds.length) {
            throw new Error(
                'This XML repeats real Blockly block IDs (' + Array.from(new Set(duplicateBlockIds)).slice(0, 5).join(', ') +
                '). It has been held back because the workspace cannot safely guarantee every connection.'
            );
        }

        const convertedCounts = new Map<string, number>();
        Array.from(convertedDom.querySelectorAll('block[type], shadow[type]')).forEach(node => {
            const type = node.getAttribute('type') || '';
            convertedCounts.set(type, (convertedCounts.get(type) || 0) + 1);
        });
        const expectedCounts = new Map<string, number>();
        sourceTypes.forEach(sourceType => {
            const targetType = legacyTypeTargets[sourceType] || sourceType;
            expectedCounts.set(targetType, (expectedCounts.get(targetType) || 0) + 1);
        });
        const lostSourceTypes = Array.from(expectedCounts.entries())
            .filter(([type, count]) => (convertedCounts.get(type) || 0) < count)
            .map(([type, count]) => type + ' (expected ' + count + ', found ' + (convertedCounts.get(type) || 0) + ')');
        if (lostSourceTypes.length) {
            throw new Error(
                'Deriv’s compatibility converter did not preserve every original strategy block: ' +
                lostSourceTypes.join(', ') +
                '. The bot has not been loaded, so its strategy is not silently changed.'
            );
        }

        const requiredBlocks = [
            'trade_definition',
            'trade_definition_market',
            'trade_definition_tradetype',
            'trade_definition_contracttype',
            'trade_definition_tradeoptions',
            'before_purchase',
            'purchase',
        ];
        const missing = requiredBlocks.filter(type => !convertedDom.querySelector('block[type="' + type + '"]'));

        // Never silently enable a disabled mandatory block: that would alter the source strategy.
        // Reject it before the user's workspace is touched so the original XML remains unchanged.
        const disabledRequiredBlocks = requiredBlocks.filter(type => type !== 'purchase').filter(type =>
            Array.from(convertedDom.querySelectorAll('block[type="' + type + '"]')).some(
                block => block.getAttribute('disabled') === 'true'
            )
        );
        if (missing.length || disabledRequiredBlocks.length) {
            throw new Error(
                'This original bot cannot be loaded without changing its strategy. ' +
                (missing.length ? 'Missing after conversion: ' + missing.join(', ') + '. ' : '') +
                (disabledRequiredBlocks.length ? 'Disabled mandatory blocks: ' + disabledRequiredBlocks.join(', ') + '. ' : '') +
                'Its original XML has been left untouched.'
            );
        }

        const tradeRoot = convertedDom.querySelector('block[type="trade_definition"]');
        const purchaseRoot = convertedDom.querySelector('block[type="before_purchase"]');
        if (
            !tradeRoot?.querySelector('statement[name="TRADE_OPTIONS"] block[type="trade_definition_market"]') ||
            !tradeRoot?.querySelector('statement[name="TRADE_OPTIONS"] block[type="trade_definition_tradetype"]') ||
            !tradeRoot?.querySelector('statement[name="TRADE_OPTIONS"] block[type="trade_definition_contracttype"]') ||
            !tradeRoot?.querySelector('statement[name="SUBMARKET"] block[type="trade_definition_tradeoptions"]') ||
            !purchaseRoot?.querySelector('statement[name="BEFOREPURCHASE_STACK"] block[type="purchase"]')
        ) {
            throw new Error(
                'The original strategy did not convert into the required connected DBot structure. ' +
                'Trade parameters, trade options and purchase conditions must be connected before this bot can be loaded.'
            );
        }

        return blockly.Xml.domToPrettyText(convertedDom);
    };

    const importOriginalBot = async (bot: FreeBot, xmlText: string) => {
        validateBotXml(bot, xmlText);
        const active = await waitForWorkspace();
        // Legacy conversion is CPU-heavy for indicator-rich bots. Cache the prepared
        // DBot XML by source URL so loading the same bot again skips that conversion.
        let compatibleXmlText = preparedBotXmlCache.get(bot.rawUrl);
        if (!compatibleXmlText) {
            compatibleXmlText = prepareCompatibleDbotXml(active.blockly, xmlText);
            preparedBotXmlCache.set(bot.rawUrl, compatibleXmlText);
        }
        const parsed = new DOMParser().parseFromString(xmlText.replace(/^\uFEFF/, ''), 'text/xml');
        const legacyConvertibleTypes = new Set([
            'bb', 'bba', 'ema', 'emaa', 'lists_create_with', 'macda', 'market',
            'rsi', 'rsia', 'sma', 'smaa', 'text_join', 'trade', 'tradeOptions',
        ]);
        const sourceTypes = Array.from(parsed.querySelectorAll('block[type], shadow[type]'))
            .map(node => node.getAttribute('type') || '')
            .filter(Boolean);
        const unsupportedTypes = Array.from(new Set(sourceTypes)).filter(type =>
            !active.blockly.Blocks?.[type] && !legacyConvertibleTypes.has(type)
        );
        if (unsupportedTypes.length) {
            throw new Error('This original bot uses Blockly blocks not supported by the current Deriv DBot engine: ' + unsupportedTypes.join(', ') + '. Its strategy has not been changed or partially loaded.');
        }

        handleTabChange(DBOT_TABS.BOT_BUILDER);
        const result = await loadDbotXml({
            block_string: compatibleXmlText,
            file_name: bot.name.replace(/\.xml$/i, ''),
            workspace: active.workspace,
            from: save_types.UNSAVED,
            drop_event: null,
            strategy_id: null,
            showIncompatibleStrategyDialog: null,
            show_snackbar: false,
        });
        if (result?.error) {
            await active.workspace.asyncClear();
            throw new Error(result.error);
        }

        const loadedBlocks = active.workspace.getAllBlocks(false);
        const importedDom = new DOMParser().parseFromString(compatibleXmlText, 'text/xml').documentElement;
        const expectedBlocks = Array.from(importedDom.querySelectorAll('block[type]'));
        const actualStrategyBlocks = loadedBlocks.filter((block: any) =>
            !(typeof block.isShadow === 'function' ? block.isShadow() : block.isShadow_)
        );
        const expectedTypeCounts = new Map<string, number>();
        const actualTypeCounts = new Map<string, number>();
        expectedBlocks.forEach((block: Element) => {
            const type = block.getAttribute('type') || '';
            expectedTypeCounts.set(type, (expectedTypeCounts.get(type) || 0) + 1);
        });
        actualStrategyBlocks.forEach((block: any) => {
            actualTypeCounts.set(block.type, (actualTypeCounts.get(block.type) || 0) + 1);
        });
        const missingBlockTypes = Array.from(expectedTypeCounts.entries())
            .filter(([type, count]) => (actualTypeCounts.get(type) || 0) < count)
            .map(([type, count]) => type + ' (expected ' + count + ', loaded ' + (actualTypeCounts.get(type) || 0) + ')');

        // Verify every original block/shadow connection survived Blockly's actual workspace import.
        const tagName = (element: Element) => element.localName || element.tagName;
        const expectedEdges: Array<{
            parentId: string;
            childId: string;
            childType: string;
            childIsShadow: boolean;
            kind: string;
            inputName: string;
        }> = [];
        Array.from(importedDom.querySelectorAll('block[id]')).forEach((parent: Element) => {
            Array.from(parent.children).forEach((connection: Element) => {
                const kind = tagName(connection);
                if (!['next', 'value', 'statement'].includes(kind)) return;
                const connectionChildren = Array.from(connection.children);
                // A real block takes precedence over its optional shadow fallback.
                const child =
                    connectionChildren.find(element => tagName(element) === 'block') ||
                    connectionChildren.find(element => tagName(element) === 'shadow');
                if (!child) return;
                expectedEdges.push({
                    parentId: parent.getAttribute('id') || '',
                    childId: child.getAttribute('id') || '',
                    childType: child.getAttribute('type') || '',
                    childIsShadow: tagName(child) === 'shadow',
                    kind,
                    inputName: connection.getAttribute('name') || '',
                });
            });
        });
        const missingConnections = expectedEdges.filter(edge => {
            if (!edge.parentId) return false;
            const parent = active.workspace.getBlockById(edge.parentId);
            if (!parent) return true;
            const child = edge.kind === 'next'
                ? parent.getNextBlock?.()
                : parent.getInputTargetBlock?.(edge.inputName);
            const childIsShadow = child
                ? typeof child.isShadow === 'function'
                    ? child.isShadow()
                    : !!child.isShadow_
                : false;
            return (
                !child ||
                child.type !== edge.childType ||
                (edge.childId && !edge.childIsShadow && child.id !== edge.childId) ||
                childIsShadow !== edge.childIsShadow
            );
        }).slice(0, 12);

        if (missingBlockTypes.length || missingConnections.length) {
            await active.workspace.asyncClear();
            throw new Error(
                'The DBot importer did not preserve the complete original strategy. ' +
                (missingBlockTypes.length ? 'Missing blocks: ' + missingBlockTypes.join(', ') + '. ' : '') +
                (missingConnections.length ? missingConnections.length + ' original block connection(s) were not preserved. ' : '') +
                'The incomplete workspace was cleared; this bot is not safe to run.'
            );
        }

        const tradeDefinition = loadedBlocks.find((block: any) => block.type === 'trade_definition' && !block.getParent?.());
        const beforePurchase = loadedBlocks.find((block: any) => block.type === 'before_purchase' && !block.getParent?.());
        const hasAncestorType = (block: any, ancestorType: string) => {
            let parent = block.getParent?.() || block.parentBlock_ || null;
            while (parent) {
                if (parent.type === ancestorType) return true;
                parent = parent.getParent?.() || parent.parentBlock_ || null;
            }
            return false;
        };
        const hasTradeOptions = loadedBlocks.some((block: any) =>
            block.type === 'trade_definition_tradeoptions' && hasAncestorType(block, 'trade_definition') && !block.disabled
        );
        const hasPurchase = loadedBlocks.some((block: any) =>
            block.type === 'purchase' && hasAncestorType(block, 'before_purchase') && !block.disabled
        );
        const hasMarket = loadedBlocks.some((block: any) =>
            block.type === 'trade_definition_market' && hasAncestorType(block, 'trade_definition') && !block.disabled
        );
        const hasTradeType = loadedBlocks.some((block: any) =>
            block.type === 'trade_definition_tradetype' && hasAncestorType(block, 'trade_definition') && !block.disabled
        );
        const hasContractType = loadedBlocks.some((block: any) =>
            block.type === 'trade_definition_contracttype' && hasAncestorType(block, 'trade_definition') && !block.disabled
        );
        if (
            !loadedBlocks.length ||
            !tradeDefinition ||
            tradeDefinition.disabled ||
            !beforePurchase ||
            beforePurchase.disabled ||
            !hasTradeOptions ||
            !hasPurchase ||
            !hasMarket ||
            !hasTradeType ||
            !hasContractType
        ) {
            await active.workspace.asyncClear();
            throw new Error(
                'DBot did not create all required connected sections. The incomplete workspace was cleared and this bot is not marked as compatible.'
            );
        }
        active.workspace.render?.();
        active.workspace.resizeContents?.();
        window.dispatchEvent(new Event('resize'));
        setMessage('Original bot loaded through Deriv’s native compatibility importer. Review its blocks and settings, then press DBot Run when ready. Demo-test first.');
    };

    const loadBot = async (bot: FreeBot) => {
        setLoadingId(bot.id);
        setMessage('Loading ' + bot.name + '…');
        try {
            const xmlText = await fetchOriginalBotXml(bot.rawUrl);
            validateBotXml(bot, xmlText);

            const blockly = (window as any).Blockly || (globalThis as any).Blockly;
            const workspace = blockly?.derivWorkspace;
            const existingBlocks = workspace?.getAllBlocks?.(false)?.length || 0;
            if (existingBlocks > 0) {
                setPendingImport({ bot, xmlText });
                setMessage('Confirm whether to replace the current Bot Builder workspace.');
                return;
            }

            await importOriginalBot(bot, xmlText);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to load this original DBot XML.');
        } finally {
            setLoadingId('');
        }
    };

    const confirmPendingImport = async () => {
        if (!pendingImport) return;
        const selected = pendingImport;
        setPendingImport(null);
        setLoadingId(selected.bot.id);
        try {
            await importOriginalBot(selected.bot, selected.xmlText);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Unable to load this original DBot XML.');
        } finally {
            setLoadingId('');
        }
    };

    return (
        <>
        {pendingImport && (
            <div className='free-bots__modal-backdrop'>
                <section className='free-bots__modal' role='dialog' aria-modal='true' aria-labelledby='free-bots-replace-title'>
                    <h2 id='free-bots-replace-title'>Replace Bot Builder workspace?</h2>
                    <p>Loading <strong>{pendingImport.bot.name}</strong> will replace the blocks currently in Bot Builder. Save your current bot first if you need it.</p>
                    <p>The original GitHub XML will be loaded unchanged. It will not start trading automatically.</p>
                    <div className='free-bots__modal-actions'>
                        <button onClick={() => setPendingImport(null)}>Cancel</button>
                        <button className='primary' onClick={confirmPendingImport}>Replace &amp; Load</button>
                    </div>
                </section>
            </div>
        )}
        <main className='free-bots'>
            <header className='free-bots__header'>
                <div>
                    <Text as='h1' size='xl' weight='bold'>Free Bots</Text>
                    <Text as='p' size='s' color='less-prominent'>
                        Original Deriv DBot XML shared by bot developers and mentors. Each file is checked on import; Demo testing is still required before trading.
                    </Text>
                </div>
                <div className='free-bots__count'>{indexLoading ? 'Loading GitHub library…' : (FEATURED_BOTS.length + indexBots.length).toLocaleString() + ' available bots'}</div>
            </header>

            <div className='free-bots__tools'>
                <input
                    aria-label='Search free bots'
                    placeholder='Search bot name or source…'
                    value={search}
                    onChange={event => { setSearch(event.target.value); setVisibleCount(24); }}
                />
            </div>

            {indexError && <div className='free-bots__message' role='status'>The additional GitHub bot library could not be loaded: {indexError}</div>}
            {message && <div className='free-bots__message' role='status'>{message}</div>}

            <section className='free-bots__grid'>
                {visibleBots.map(bot => (
                    <article className='free-bots__card' key={bot.id}>
                        <div className='free-bots__card-top'>
                            <span className='free-bots__tag'>{bot.contract}</span>
                        </div>
                        <h2>{bot.name}</h2>
                        <p className='free-bots__creator'>Source: {bot.repository}</p>
                        <p className='free-bots__creator'>Status: source listed — not Demo-tested</p>
                        <p className='free-bots__description'>{bot.description}</p>
                        <dl>
                            <div><dt>Market</dt><dd>{bot.market}</dd></div>
                            <div><dt>Configured symbol</dt><dd>{bot.symbol}</dd></div>
                            <div><dt>License</dt><dd>{bot.licenseLabel || 'See source repository'}</dd></div>
                            {bot.riskGrade && <div><dt>ORSTAC risk grade</dt><dd>{bot.riskGrade}</dd></div>}
                        </dl>
                        <div className='free-bots__actions'>
                            <button
                                className='primary'
                                title='Loads into Bot Builder only. Review the strategy and press Run there when ready; no trade starts automatically.'
                                disabled={loadingId !== '' && loadingId !== bot.id}
                                onClick={() => loadBot(bot)}
                            >
                                {loadingId === bot.id ? 'Loading original XML…' : 'Load & Run'}
                            </button>
                            <a href={bot.sourceUrl} target='_blank' rel='noreferrer'>Original GitHub file</a>
                        </div>
                    </article>
                ))}
                {!visibleBots.length && <div className='free-bots__empty'>No bots match that search.</div>}
            </section>
            <div ref={loadMoreSentinelRef} className='free-bots__load-sentinel' aria-hidden='true' />
            <div className='free-bots__pagination'>
                <span>Showing {Math.min(visibleBots.length, filteredBots.length).toLocaleString()} of {filteredBots.length.toLocaleString()} bots</span>
                {visibleBots.length < filteredBots.length && (
                    <button
                        className='free-bots__load-more'
                        onClick={() => setVisibleCount(value => Math.min(value + pageSize, filteredBots.length))}
                    >
                        Show next {Math.min(pageSize, filteredBots.length - visibleBots.length)} bots
                    </button>
                )}
            </div>
        </main>
        </>
    );
};

export default FreeBots;
