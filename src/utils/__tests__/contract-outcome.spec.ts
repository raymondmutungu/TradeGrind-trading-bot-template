import { getContractOutcome } from '../contract-outcome';

describe('getContractOutcome', () => {
    it('preserves Deriv final won and lost statuses', () => {
        expect(getContractOutcome('won', -2)).toBe('won');
        expect(getContractOutcome('lost', 2)).toBe('lost');
    });

    it('uses realised profit for contracts closed early with sold status', () => {
        expect(getContractOutcome('sold', 3.5)).toBe('won');
        expect(getContractOutcome('sold', -1.25)).toBe('lost');
    });

    it('uses realised profit when the status is not a final win/loss value', () => {
        expect(getContractOutcome('open', 4)).toBe('won');
        expect(getContractOutcome(undefined, -4)).toBe('lost');
    });
});
