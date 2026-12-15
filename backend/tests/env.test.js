jest.mock('dotenv', () => ({
  config: jest.fn(),
}));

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

  it('defaults ALLOW_PRIVATE_TARGETS by NODE_ENV and parses strictly', () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousJwtSecret = process.env.JWT_SECRET;
    const previousAllowPrivate = process.env.ALLOW_PRIVATE_TARGETS;

    try {
      delete process.env.ALLOW_PRIVATE_TARGETS;
      process.env.NODE_ENV = 'development';
      jest.isolateModules(() => {
        expect(require('../src/config/env').allowPrivateTargets).toBe(true);
      });

      process.env.NODE_ENV = 'test';
      jest.isolateModules(() => {
        expect(require('../src/config/env').allowPrivateTargets).toBe(true);
      });

      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'a'.repeat(32);
      jest.isolateModules(() => {
        expect(require('../src/config/env').allowPrivateTargets).toBe(false);
      });

      process.env.ALLOW_PRIVATE_TARGETS = 'true';
      jest.isolateModules(() => {
        expect(require('../src/config/env').allowPrivateTargets).toBe(true);
      });

      process.env.NODE_ENV = 'development';
      process.env.ALLOW_PRIVATE_TARGETS = 'false';
      jest.isolateModules(() => {
        expect(require('../src/config/env').allowPrivateTargets).toBe(false);
      });

      process.env.ALLOW_PRIVATE_TARGETS = 'yes';
      expect(() => {
        jest.isolateModules(() => require('../src/config/env'));
      }).toThrow('ALLOW_PRIVATE_TARGETS must be strictly "true" or "false"');
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = previousJwtSecret;
      if (previousAllowPrivate === undefined) delete process.env.ALLOW_PRIVATE_TARGETS;
      else process.env.ALLOW_PRIVATE_TARGETS = previousAllowPrivate;
    }
  });
});
