// src/api/index.js
import axiosInstance from '../utils/axios';
import { saveOrderToken } from '../utils/orderTokens';

export const api = {
  // Products
  getProducts: () => axiosInstance.get('products/').then((r) => r.data),
  getProduct: (id) => axiosInstance.get(`products/${id}/`).then((r) => r.data),

  // Orders (baseURL already includes 'api/')
  createOrder: (payload) =>
    axiosInstance.post('orders/', payload).then((r) => {
      saveOrderToken(r.data.token);   // remember the ticket on this device
      return r.data;
    }),

  // `token` is the private order ticket, not the numeric id
  getOrder: (token) =>
    axiosInstance.get(`orders/${token}/`).then((r) => {
      saveOrderToken(token);          // opening a link adds it to this device
      return r.data;
    }),

  getMyOrders: (tokens) =>
    axiosInstance.post('orders/lookup/', { tokens }).then((r) => r.data),

  // M-Pesa (orderToken, not the numeric id)
  initiateMpesa: (orderToken, payload) =>
    axiosInstance.post(`mpesa/initiate/${orderToken}/`, payload).then((r) => r.data),
  getMpesaStatus: (checkoutId) =>
    axiosInstance.get(`mpesa/status/${checkoutId}/`).then((r) => r.data),
};