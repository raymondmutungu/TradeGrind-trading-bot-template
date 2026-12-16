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

    it('restores Blockly events when conversion returns early for native DBot XML', () => {
        const converter = Object.create(BlockConversion.prototype);
        const xml = parseXml('<xml is_dbot="true"><block type="trade_definition"/></xml>');
        converter.runConversion = jest.fn(node => node);

        expect(converter.convertStrategy(xml, jest.fn())).toBe(xml);
        expect(window.Blockly.Events.disable).toHaveBeenCalledTimes(1);
        expect(window.Blockly.Events.enable).toHaveBeenCalledTimes(1);
    });
});
