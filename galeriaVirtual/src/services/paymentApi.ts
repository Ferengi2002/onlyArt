import api from './api';

export interface BillingAddress {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
}

function sanitizeString(input: string): string {
    return input.trim().replace(/[<>]/g, '');
}

export const paymentApi = {

    list: () => api.get('/payments/methods'),


    addCard: (
        cardNumber: string,
        expiryMonth: number,
        expiryYear: number,
        cvv: string,
        holderName: string,
        billingAddress: BillingAddress
    ) => {

        const sanitizedData = {
            type: 'credit_card',
            cardNumber: cardNumber.replace(/\s+/g, ''),
            expiryMonth,
            expiryYear,
            cvv: cvv.replace(/\D/g, ''),
            holderName: sanitizeString(holderName),
            billingAddress: {
                street: sanitizeString(billingAddress.street),
                city: sanitizeString(billingAddress.city),
                state: sanitizeString(billingAddress.state),
                zipCode: sanitizeString(billingAddress.zipCode),
                country: sanitizeString(billingAddress.country),
            },
        };

        return api.post('/payments/methods', sanitizedData);
    },
};
