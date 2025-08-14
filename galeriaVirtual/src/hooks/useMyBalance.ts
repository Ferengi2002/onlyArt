import { useEffect, useState } from 'react';
import api from '../services/api';

interface Transaction {
    id: string;
    status: string;
    totalAmount: number | string | null;
}

export function useBalance(enabled = false) {
    const [balance, setBalance] = useState(0);
    const [, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!enabled) return;

        let isMounted = true;

        const fetchBalance = async () => {
            try {
                const { data } = await api.get('transactions/sales');

                if (!Array.isArray(data)) {
                    throw new Error('Formato inesperado de respuesta.');
                }

                const total = (data as Transaction[])
                    .filter((t) => t.status === 'confirmed')
                    .reduce((sum, t) => {
                        const amount = Number(t.totalAmount ?? 0);
                        return isNaN(amount) ? sum : sum + amount;
                    }, 0);

                if (isMounted) setBalance(total);
            } catch (err: any) {
                if (isMounted) setError('Error al calcular el saldo.');
            }
        };

        fetchBalance();

        return () => {
            isMounted = false;
        };
    }, [enabled]);

    return balance;
}
