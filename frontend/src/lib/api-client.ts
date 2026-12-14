import axios from 'axios';

// Header Authorization và interceptor refresh khi 401 được gắn ở Phase 4/8 (rule data-fetching).
export const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});
