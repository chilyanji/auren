import { api, unwrap, unwrapWithMeta } from './api.js';

export const addressService = {
  list:       ()               => api.get('/addresses').then(unwrap),
  add:        (payload)        => api.post('/addresses', payload).then(unwrap),
  update:     (id, payload)    => api.patch(`/addresses/${id}`, payload).then(unwrap),
  remove:     (id)             => api.delete(`/addresses/${id}`).then(unwrap),
  setDefault: (id)             => api.post(`/addresses/${id}/default`).then(unwrap),
};

export const orderService = {
  place:  (payload)     => api.post('/orders', payload).then(unwrap),
  list:   (params = '') => api.get(`/orders${params}`).then(unwrapWithMeta),
  get:    (orderNumber) => api.get(`/orders/${orderNumber}`).then(unwrap),
  cancel: (orderNumber, reason) =>
            api.post(`/orders/${orderNumber}/cancel`, { reason }).then(unwrap),
};

export const paymentService = {
  /** Opens or reuses the gateway order for an unpaid online order. */
  start:  (orderNumber) => api.post(`/payments/order/${orderNumber}`).then(unwrap),
  verify: (payload)     => api.post('/payments/verify', payload).then(unwrap),
  failed: (orderNumber, reason) =>
            api.post('/payments/failed', { orderNumber, reason }).then(unwrap),
  serviceability: (pincode, subtotal = 0, mode = 'surface') =>
            api.get(`/payments/serviceability/${pincode}?subtotal=${subtotal}&mode=${mode}`)
               .then(unwrap),
};
