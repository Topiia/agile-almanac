import request from 'supertest';
import app from './server';

describe('Security Configuration', () => {
  describe('Helmet Security Headers', () => {
    it('should add security headers to responses', async () => {
      const response = await request(app).get('/health');

      // Helmet adds various security headers
      expect(response.headers['x-dns-prefetch-control']).toBeDefined();
      expect(response.headers['x-frame-options']).toBeDefined();
      expect(response.headers['x-content-type-options']).toBeDefined();
      expect(response.headers['x-download-options']).toBeDefined();
    });
  });

  describe('CORS Configuration', () => {
    it('should allow requests from allowed origins', async () => {
      const allowedOrigin = process.env.CORS_ORIGIN?.split(',')[0] || 'http://localhost:3000';
      
      const response = await request(app)
        .get('/health')
        .set('Origin', allowedOrigin);

      expect(response.status).not.toBe(500);
      expect(response.headers['access-control-allow-origin']).toBe(allowedOrigin);
    });

    it('should handle requests with no origin', async () => {
      const response = await request(app).get('/health');

      // Requests with no origin (like curl) should be allowed
      expect(response.status).toBe(200);
    });

    it('should block requests from unauthorized origins', async () => {
      const unauthorizedOrigin = 'http://malicious-site.com';
      
      const response = await request(app)
        .options('/api/auth/login')
        .set('Origin', unauthorizedOrigin)
        .set('Access-Control-Request-Method', 'POST');

      // CORS should not set allow-origin header for unauthorized origins
      expect(response.headers['access-control-allow-origin']).not.toBe(unauthorizedOrigin);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await request(app).get('/api/non-existent-route');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        error: {
          message: 'Resource not found',
          code: 'NOT_FOUND',
        },
      });
    });

    it('should not leak stack traces in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app).get('/api/non-existent-route');

      expect(response.body.error.stack).toBeUndefined();

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Health Check', () => {
    it('should respond to health check', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: 'ok',
        message: 'Server is running',
      });
    });
  });
});
