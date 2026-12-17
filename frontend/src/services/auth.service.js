import { api, unwrap } from './api.js';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then(unwrap),
  login:    (payload) => api.post('/auth/login', payload).then(unwrap),
  logout:   ()        => api.post('/auth/logout').then(unwrap),
  me:       ()        => api.get('/auth/me').then(unwrap),
  updateProfile:  (payload) => api.patch('/auth/me', payload).then(unwrap),
  changePassword: (payload) => api.post('/auth/change-password', payload).then(unwrap),
};