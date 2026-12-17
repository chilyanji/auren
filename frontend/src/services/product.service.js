import { api, unwrap, unwrapWithMeta } from './api.js';

export const productService = {
  /**
   * The browser's query string is passed through verbatim — the Phase 4 URL
   * contract and the Phase 8 API contract are the same contract, so there is
   * nothing to translate.
   */
  list: ({ categorySlug = null, search = '', signal } = {}) => {
    const path = categorySlug ? `/products/category/${categorySlug}` : '/products';
    return api.get(`${path}${search}`, { signal }).then(unwrapWithMeta);
  },

  homepage: ({ signal } = {}) => api.get('/products/homepage', { signal }).then(unwrap),

  getBySlug: (slug, { signal } = {}) =>
    api.get(`/products/${slug}`, { signal }).then(unwrap).then((d) => d.product),

  getRelated: (slug, { signal } = {}) =>
    api.get(`/products/${slug}/related`, { signal }).then(unwrap),

  brands: ({ signal } = {}) => api.get('/brands', { signal }).then(unwrap),
  categories: ({ signal } = {}) => api.get('/categories', { signal }).then(unwrap),
};