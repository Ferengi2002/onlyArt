import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import { CartProvider } from './context/CartContext';
import { PurchasedProvider } from './context/PurchasedContext';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <CartProvider>
      <PurchasedProvider>
        <BrowserRouter>
          <App />
          <Toaster position="top-right" />
        </BrowserRouter>
      </PurchasedProvider>
    </CartProvider>
  </AuthProvider>
);
