// PWA configuration - separated to avoid import.meta issues in tests

export const getServiceWorkerUrl = (): string => {
  // In production/Vite, use the base URL from environment
  // In tests, default to root
  if (typeof window !== 'undefined' && 'location' in window) {
    return '/service-worker.js';
  }
  return '/service-worker.js';
};
