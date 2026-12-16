/**
 * Resolve the user-facing outcome of a completed Deriv contract.
 *
 * Deriv reports "sold" when a contract is closed early; that is not itself
 * a loss. For early sales, use the final realised profit to determine the
 * outcome. Explicit terminal "won"/"lost" statuses remain authoritative.
 */
export const getContractOutcome = (status: string | undefined, profit: number | string | undefined) => {
    if (status === 'won' || status === 'lost') return status;

    const realisedProfit = Number(profit);
    return Number.isFinite(realisedProfit) && realisedProfit > 0 ? 'won' : 'lost';
};
