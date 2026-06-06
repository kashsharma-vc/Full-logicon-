import axios from 'axios';

// Uses Vite environment variables if available, otherwise defaults to your local Django server
let envApi = import.meta.env.VITE_API_URL;
if (envApi && envApi.endsWith('/')) {
  envApi = envApi.slice(0, -1);
}
if (envApi && envApi.endsWith('/api')) {
  envApi = envApi.slice(0, -4);
}
const BASE_URL = envApi ? `${envApi}/api` : `http://${window.location.hostname}:8000/api`;

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - ready for when we integrate authentication
api.interceptors.request.use((config) => {
  // E.g., const token = localStorage.getItem('accessToken');
  // if (token) {
  //   config.headers.Authorization = `Bearer ${token}`;
  // }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export default api;