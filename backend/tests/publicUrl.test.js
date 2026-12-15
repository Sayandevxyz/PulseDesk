const axios = require('axios');
const env = require('../src/config/env');
const {
  createPublicLookup,
  isPublicAddress,
  isValidMonitorUrl,
  parseMonitorUrl,
} = require('../src/utils/publicUrl');
const { probeEndpoint } = require('../src/services/checkService');

describe('public monitor URL validation', () => {
  const originalAllowPrivate = env.allowPrivateTargets;

  afterEach(() => {
    env.allowPrivateTargets = originalAllowPrivate;
  });

  describe('when ALLOW_PRIVATE_TARGETS is false', () => {
    beforeEach(() => {
      env.allowPrivateTargets = false;
    });

    it.each([
      'http://127.0.0.1/health',
      'http://127.0.0.1:5000/demo/flaky',
      'http://10.0.0.1/health',
      'http://169.254.169.254/latest/meta-data',
      'http://[::1]/health',
      'http://[::ffff:127.0.0.1]/health',
    ])('rejects private or reserved URL %s', (url) => {
      expect(isValidMonitorUrl(url)).toBe(false);
    });

    it('accepts public HTTP URLs and rejects embedded credentials', () => {
      expect(isValidMonitorUrl('https://status.example.com/health')).toBe(true);
      expect(isValidMonitorUrl('https://user:pass@status.example.com/health')).toBe(false);
      expect(() => parseMonitorUrl('ftp://status.example.com')).toThrow();
    });

    it('classifies public and private IP addresses', () => {
      expect(isPublicAddress('8.8.8.8')).toBe(true);
      expect(isPublicAddress('2001:4860:4860::8888')).toBe(true);
      expect(isPublicAddress('192.168.1.1')).toBe(false);
      expect(isPublicAddress('::ffff:127.0.0.1')).toBe(false);
    });

    it('rejects DNS answers containing any private address', async () => {
      const lookup = createPublicLookup(
        jest.fn().mockResolvedValue([
          { address: '8.8.8.8', family: 4 },
          { address: '10.0.0.8', family: 4 },
        ])
      );

      await expect(
        new Promise((resolve, reject) =>
          lookup('status.example.com', {}, (error, address) => {
            if (error) {
              reject(error);
              return;
            }
            resolve(address);
          })
        )
      ).rejects.toThrow('private or reserved');
    });

    it('rejects localhost DNS answers when flag is false', async () => {
      const lookup = createPublicLookup(
        jest.fn().mockResolvedValue([{ address: '127.0.0.1', family: 4 }])
      );

      await expect(
        new Promise((resolve, reject) =>
          lookup('localhost', {}, (error, address) => {
            if (error) {
              reject(error);
              return;
            }
            resolve(address);
          })
        )
      ).rejects.toThrow('private or reserved');
    });

    it('returns only validated public DNS addresses to the socket lookup', async () => {
      const resolve = jest.fn().mockResolvedValue([
        { address: '8.8.8.8', family: 4 },
        { address: '2001:4860:4860::8888', family: 6 },
      ]);
      const lookup = createPublicLookup(resolve);

      await expect(
        new Promise((resolveResult, reject) => {
          lookup('status.example.com', { all: true }, (error, addresses) => {
            if (error) {
              reject(error);
              return;
            }
            resolveResult(addresses);
          });
        })
      ).resolves.toEqual([
        { address: '8.8.8.8', family: 4 },
        { address: '2001:4860:4860::8888', family: 6 },
      ]);
    });

    it('does not send requests to private IP literals', async () => {
      const axiosSpy = jest.spyOn(axios, 'get');

      try {
        const result = await probeEndpoint({
          url: 'http://127.0.0.1/health',
          timeoutMs: 1000,
          expectedStatus: 200,
        });

        expect(axiosSpy).not.toHaveBeenCalled();
        expect(result.isUp).toBe(false);
      } finally {
        axiosSpy.mockRestore();
      }
    });

    it('blocks private-IP redirects and disables proxy-based bypasses', async () => {
      const axiosSpy = jest.spyOn(axios, 'get').mockImplementation((_url, options) => {
        expect(options.proxy).toBe(false);
        expect(() => options.beforeRedirect({ protocol: 'http:', hostname: '127.0.0.1' })).toThrow(
          'private or reserved'
        );
        return Promise.resolve({ status: 200 });
      });

      try {
        const result = await probeEndpoint({
          url: 'https://status.example.com/health',
          timeoutMs: 1000,
          expectedStatus: 200,
        });

        expect(result.isUp).toBe(true);
      } finally {
        axiosSpy.mockRestore();
      }
    });
  });

  describe('when ALLOW_PRIVATE_TARGETS is true', () => {
    beforeEach(() => {
      env.allowPrivateTargets = true;
    });

    it('allows localhost and 127.0.0.1 monitor URLs while still rejecting ftp and credentials', () => {
      expect(isValidMonitorUrl('http://localhost:5000/demo/flaky')).toBe(true);
      expect(isValidMonitorUrl('http://127.0.0.1:5000/demo/flaky')).toBe(true);
      expect(isValidMonitorUrl('ftp://localhost:5000/demo/flaky')).toBe(false);
      expect(isValidMonitorUrl('http://user:pass@localhost:5000/demo/flaky')).toBe(false);
    });

    it('allows private/loopback DNS answers in createPublicLookup', async () => {
      const lookup = createPublicLookup(
        jest.fn().mockResolvedValue([{ address: '127.0.0.1', family: 4 }])
      );

      await expect(
        new Promise((resolve, reject) =>
          lookup('localhost', {}, (error, address, family) => {
            if (error) {
              reject(error);
              return;
            }
            resolve({ address, family });
          })
        )
      ).resolves.toEqual({ address: '127.0.0.1', family: 4 });
    });

    it('allows probing localhost and redirects to 127.0.0.1', async () => {
      const axiosSpy = jest.spyOn(axios, 'get').mockImplementation((_url, options) => {
        expect(() =>
          options.beforeRedirect({ protocol: 'http:', hostname: '127.0.0.1' })
        ).not.toThrow();
        return Promise.resolve({ status: 200 });
      });

      try {
        const result = await probeEndpoint({
          url: 'http://localhost:5000/demo/flaky',
          timeoutMs: 1000,
          expectedStatus: 200,
        });

        expect(axiosSpy).toHaveBeenCalledTimes(1);
        expect(result.isUp).toBe(true);
      } finally {
        axiosSpy.mockRestore();
      }
    });
  });
});
