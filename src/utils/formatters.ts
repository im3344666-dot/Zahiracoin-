export const formatCoinBalance = (amount: number | undefined | null) => {
    if (!amount) return "0";
    if (amount >= 1e9) {
        return (amount / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    }
    if (amount >= 1e6) {
        return (amount / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    }
    if (amount >= 10000) {
        return (amount / 1e3).toFixed(2).replace(/\.00$/, '') + 'K';
    }
    return amount.toLocaleString(undefined, { maximumFractionDigits: 4 });
};
