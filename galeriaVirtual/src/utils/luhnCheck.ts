const BINs: Record<string, RegExp> = {
    Visa: /^4\d{12,18}$/,
    MasterCard: /^5[1-5]\d{14}$/,
    AmEx: /^3[47]\d{13}$/,
    Discover: /^6(?:011|5\d{2})\d{12}$/,
};

export function detectCardType(number: string): string {
    const num = number.replace(/\D/g, '');
    return (Object.entries(BINs).find(([, re]) => re.test(num)) || [''])[0];
}

function luhnOk(num: string): boolean {
    let sum = 0;
    let shouldDouble = false;
    for (let i = num.length - 1; i >= 0; i--) {
        let digit = parseInt(num[i], 10);
        if (shouldDouble) {
            digit *= 2;
            if (digit > 9) digit -= 9;
        }
        sum += digit;
        shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
}

export function isValidCardNumber(card: string): boolean {
    const clean = card.replace(/\D/g, '');

    if (clean.length < 13 || clean.length > 19) return false;

    if (/^(\d)\1+$/.test(clean)) return false;

    if (!detectCardType(clean)) return false;


    return luhnOk(clean);
}
