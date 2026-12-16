import BlockConversion from '../backward-compatibility';

jest.mock('@deriv-com/translations', () => ({ localize: value => value }));
jest.mock('../../constants/config', () => ({ config: () => ({ opposites: {} }) }));
jest.mock('../../services/api/api-helpers', () => ({ __esModule: true, default: { instance: { active_symbols: [] } } }));
jest.mock('../../utils', () => ({ convertStrategyToIsDbot: jest.fn() }));

describe('BlockConversion DBot XML compatibility', () => {
    const parseXml = source => new DOMParser().parseFromString(source, 'application/xml').documentElement;

    beforeEach(() => {
        window.Blockly = { Events: { disable: jest.fn(), enable: jest.fn() } };
    });

    afterEach(() => {
        delete window.Blockly;
    });

    it('renames every matching legacy field and preserves unrelated XML values', () => {
        const xml = parseXml(`
            <xml>
                <block type="trade_definition_market">
                    <field name="MARKET_LIST">volidx</field>
                    <field name="MARKET_LIST">volidx</field>
                    <field name="TRADETYPECAT_LIST">endsinout</field>
                    <field name="TRADETYPECAT_LIST">callputequal</field>
                    <field name="TRADETYPE_LIST">risefall</field>
                    <field name="SYMBOL_LIST">R_100</field>
                </block>
            </xml>
        `);
        const converter = Object.create(BlockConversion.prototype);

        const result = converter.updateRenamedFields(xml);

        expect(Array.from(result.querySelectorAll('field[name="MARKET_LIST"]')).map(field => field.textContent))
            .toEqual(['synthetic_index', 'synthetic_index']);
        expect(Array.from(result.querySelectorAll('field[name="TRADETYPECAT_LIST"]')).map(field => field.textContent))
            .toEqual(['inout', 'callput']);
        expect(result.querySelector('field[name="TRADETYPE_LIST"]').textContent).toBe('callput');
        expect(result.querySelector('field[name="SYMBOL_LIST"]').textContent).toBe('R_100');
    });

    it('restores Blockly events after successful conversion', () => {
        const converter = Object.create(BlockConversion.prototype);
        const xml = parseXml('<xml is_dbot="true"><block type="trade_definition"/></xml>');
        converter.runConversion = jest.fn(() => xml);

        expect(converter.convertStrategy(xml, jest.fn())).toBe(xml);
        expect(window.Blockly.Events.disable).toHaveBeenCalledTimes(1);
        expect(window.Blockly.Events.enable).toHaveBeenCalledTimes(1);
    });

    it('restores Blockly events when conversion throws', () => {
        const converter = Object.create(BlockConversion.prototype);
        const xml = parseXml('<xml><block type="trade"/></xml>');
        converter.runConversion = jest.fn(() => { throw new Error('conversion failed'); });

        expect(() => converter.convertStrategy(xml, jest.fn())).toThrow('conversion failed');
        expect(window.Blockly.Events.disable).toHaveBeenCalledTimes(1);
        expect(window.Blockly.Events.enable).toHaveBeenCalledTimes(1);
    });

    it('normalizes native DBot XML without changing its original blocks or connections', () => {
        const converter = Object.create(BlockConversion.prototype);
        const xml = parseXml(`
            <xml is_dbot="true">
                <block type="trade_definition" id="trade-root">
                    <statement name="TRADE_OPTIONS">
                        <block type="trade_definition_market" id="market">
                            <field name="MARKET_LIST">volidx</field>
                            <next>
                                <block type="trade_definition_tradetype" id="trade-type">
                                    <field name="TRADETYPE_LIST">risefall</field>
                                    <next>
                                        <block type="trade_definition_contracttype" id="contract-type"/>
                                    </next>
                                </block>
                            </next>
                        </block>
                    </statement>
                    <statement name="SUBMARKET">
                        <block type="trade_definition_tradeoptions" id="trade-options"/>
                    </statement>
                </block>
                <block type="before_purchase" id="before-purchase">
                    <statement name="BEFOREPURCHASE_STACK">
                        <block type="purchase" id="purchase"/>
                    </statement>
                </block>
            </xml>
        `);

        const result = converter.convertStrategy(xml, jest.fn());

        expect(result.querySelectorAll('block').length).toBe(7);
        expect(result.querySelector('#trade-root')).not.toBeNull();
        expect(result.querySelector('statement[name="TRADE_OPTIONS"] > block#market')).not.toBeNull();
        expect(result.querySelector('#market > next > block#trade-type > next > block#contract-type')).not.toBeNull();
        expect(result.querySelector('statement[name="SUBMARKET"] > block#trade-options')).not.toBeNull();
        expect(result.querySelector('statement[name="BEFOREPURCHASE_STACK"] > block#purchase')).not.toBeNull();
        expect(result.querySelector('field[name="MARKET_LIST"]').textContent).toBe('synthetic_index');
        expect(result.querySelector('field[name="TRADETYPE_LIST"]').textContent).toBe('callput');
        expect(window.Blockly.Events.disable).toHaveBeenCalledTimes(1);
        expect(window.Blockly.Events.enable).toHaveBeenCalledTimes(1);
    });
});
