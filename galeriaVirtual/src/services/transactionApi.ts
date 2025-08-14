import api from './api';

export const transactionApi = {
    mySales: () => api.get('/transactions/sales'),

    myPurchases: () => api.get('/transactions/me'),


    create: (
        artworkIds: string[],
        paymentMethodId: string,
        paymentMethod: 'credit_card' | 'paypal' = 'credit_card'
    ) => {

        if (!Array.isArray(artworkIds) || !artworkIds.length) {
            throw new Error('Debe proporcionar al menos una obra para la compra.');
        }
        if (!paymentMethodId) {
            throw new Error('Falta el ID del método de pago.');
        }

        return api.post('/transactions', {
            artworkIds,
            paymentMethodId,
            paymentMethod,
        });
    },


    status: (id: string) => {
        if (!id) throw new Error('ID de transacción requerido.');
        return api.get(`/transactions/${id}`);
    },

    cancel: (id: string) => {
        if (!id) throw new Error('ID de transacción requerido para cancelar.');
        return api.post(`/transactions/${id}/cancel`);
    },
};
