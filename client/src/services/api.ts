import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import { store } from '../store';
import { logger } from '../utils/logger';

// Map to track pending requests by their unique key
const pendingRequests = new Map<string, Promise<AxiosResponse<any>>>();

/**
 * Generates a unique key for a request based on method, URL, and data
 * @param config - Axios request configuration
 * @returns A unique string key for the request
 */
function getRequestKey(config: AxiosRequestConfig): string {
  const { method = 'get', url = '', data, params } = config;
  // Create a unique key combining method, URL, and serialized data/params
  const dataKey = data ? JSON.stringify(data) : '';
  const paramsKey = params ? JSON.stringify(params) : '';
  return `${method.toUpperCase()}:${url}:${dataKey}:${paramsKey}`;
}

// Create axios instance with base configuration
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to inject JWT token
api.interceptors.request.use(
  (config) => {
    const state = store.getState();
    const token = state.auth.token;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - could dispatch logout action here
      logger.error('Authentication error', {
        context: { statusCode: error.response?.status },
        error: error.response?.data,
      });
    }
    return Promise.reject(error);
  }
);

// Wrap the axios instance to track pending requests
const apiWithDeduplication = {
  get: <T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> => {
    const requestKey = getRequestKey({ method: 'get', url, ...config });
    const pending = pendingRequests.get(requestKey);
    if (pending) {
      return pending as Promise<AxiosResponse<T>>;
    }

    const promise = api.get<T>(url, config);
    pendingRequests.set(requestKey, promise as Promise<AxiosResponse<any>>);

    // Clean up on completion
    promise.finally(() => {
      pendingRequests.delete(requestKey);
    });

    return promise;
  },

  post: <T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> => {
    // Skip deduplication for authentication endpoints (not idempotent)
    const skipDeduplication = url.includes('/auth/register') ||
      url.includes('/auth/login') ||
      url.includes('/auth/logout');

    if (!skipDeduplication) {
      const requestKey = getRequestKey({ method: 'post', url, data, ...config });
      const pending = pendingRequests.get(requestKey);
      if (pending) {
        return pending as Promise<AxiosResponse<T>>;
      }

      const promise = api.post<T>(url, data, config);
      pendingRequests.set(requestKey, promise as Promise<AxiosResponse<any>>);

      // Clean up on completion
      promise.finally(() => {
        pendingRequests.delete(requestKey);
      });

      return promise;
    }

    // For auth endpoints, don't use deduplication
    return api.post<T>(url, data, config);
  },

  put: <T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> => {
    const requestKey = getRequestKey({ method: 'put', url, data, ...config });
    const pending = pendingRequests.get(requestKey);
    if (pending) {
      return pending as Promise<AxiosResponse<T>>;
    }

    const promise = api.put<T>(url, data, config);
    pendingRequests.set(requestKey, promise as Promise<AxiosResponse<any>>);

    // Clean up on completion
    promise.finally(() => {
      pendingRequests.delete(requestKey);
    });

    return promise;
  },

  delete: <T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> => {
    const requestKey = getRequestKey({ method: 'delete', url, ...config });
    const pending = pendingRequests.get(requestKey);
    if (pending) {
      return pending as Promise<AxiosResponse<T>>;
    }

    const promise = api.delete<T>(url, config);
    pendingRequests.set(requestKey, promise as Promise<AxiosResponse<any>>);

    // Clean up on completion
    promise.finally(() => {
      pendingRequests.delete(requestKey);
    });

    return promise;
  },
};

export default apiWithDeduplication;
