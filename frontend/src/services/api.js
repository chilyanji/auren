import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15_000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    /* A cancelled request is not a failure — it means newer filters
       superseded it. Must be checked FIRST: a cancel has no .response,
       so the network branch below would misreport it as "server down". */
    if (axios.isCancel(error)) {
      return Promise.reject({ aborted: true, status: 0, message: 'Request cancelled', details: null });
    }

    if (error.response) {
      return Promise.reject({
        aborted: false,
        status: error.response.status,
        message: error.response.data?.message ?? 'Request failed',
        details: error.response.data?.details ?? null,
      });
    }

    return Promise.reject({
      aborted: false,
      status: 0,
      message: error.code === 'ECONNABORTED'
        ? 'The request timed out. Please try again.'
        : 'Could not reach the server. Is the API running?',
      details: null,
    });
  },
);

export const unwrap = (response) => response.data?.data ?? null;

/** Some endpoints need `meta` (pagination, facets) alongside `data`. */
export const unwrapWithMeta = (response) => ({
  data: response.data?.data ?? null,
  meta: response.data?.meta ?? null,
});