import { api, unwrap } from './api.js';

export const cartService = {
  get:        ()                       => api.get('/cart').then(unwrap),
  add:        (productId, sku, quantity = 1) =>
                 api.post('/cart/items', { productId, sku, quantity }).then(unwrap),
  update:     (sku, quantity)          => api.patch(`/cart/items/${sku}`, { quantity }).then(unwrap),
  remove:     (sku)                    => api.delete(`/cart/items/${sku}`).then(unwrap),
  clear:      ()                       => api.delete('/cart').then(unwrap),
  merge:      (items)                  => api.post('/cart/merge', { items }).then(unwrap),
  preview:    (items)                  => api.post('/cart/preview', { items }).then(unwrap),
};

export const wishlistService = {
  get:    ()          => api.get('/wishlist').then(unwrap),
  add:    (productId) => api.post(`/wishlist/${productId}`).then(unwrap),
  remove: (productId) => api.delete(`/wishlist/${productId}`).then(unwrap),
};