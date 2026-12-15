describe('environment configuration', () => {
  it('falls back to 3 when FAILURE_THRESHOLD is not a positive integer', () => {
    const previousFailureThreshold = process.env.FAILURE_THRESHOLD;
    process.env.FAILURE_THRESHOLD = 'not-a-number';

    try {
      jest.isolateModules(() => {
        const env = require('../src/config/env');
        expect(env.failureThreshold).toBe(3);
      });
    } finally {
      if (previousFailureThreshold === undefined) {
        delete process.env.FAILURE_THRESHOLD;
      } else {
        process.env.FAILURE_THRESHOLD = previousFailureThreshold;
      }
    }
  });

  it('requires a strong JWT secret in production', () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousJwtSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'short-secret';

    try {
      expect(() => {
        jest.isolateModules(() => require('../src/config/env'));
      }).toThrow('JWT_SECRET must be set to a value of at least 32 bytes in production');
    } finally {
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
      if (previousJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = previousJwtSecret;
      }
    }
  });

  it('accepts a sufficiently long JWT secret in production', () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousJwtSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a'.repeat(32);

    try {
      jest.isolateModules(() => {
        const env = require('../src/config/env');
        expect(env.jwtSecret).toBe(process.env.JWT_SECRET);
      });
    } finally {
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
      if (previousJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = previousJwtSecret;
      }
    }
  });
});
