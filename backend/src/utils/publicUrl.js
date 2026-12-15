const dns = require('node:dns/promises');
const net = require('node:net');
const ipaddr = require('ipaddr.js');
const env = require('../config/env');

function isPublicAddress(address) {
  try {
    return ipaddr.process(address).range() === 'unicast';
  } catch {
    return false;
  }
}

function assertPublicHostname(hostname, options = {}) {
  const allowPrivateTargets = options.allowPrivateTargets ?? env.allowPrivateTargets;
  if (allowPrivateTargets) {
    return;
  }

  const normalizedHostname = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(normalizedHostname) && !isPublicAddress(normalizedHostname)) {
    throw new Error('Monitor URL must not target a private or reserved IP address.');
  }
}

function parseMonitorUrl(value, options = {}) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Monitor URL must use HTTP or HTTPS.');
  }
  if (url.username || url.password) {
    throw new Error('Monitor URL must not include credentials.');
  }

  assertPublicHostname(url.hostname, options);
  return url;
}

function isValidMonitorUrl(value, options = {}) {
  try {
    parseMonitorUrl(value, options);
    return true;
  } catch {
    return false;
  }
}

function createPublicLookup(resolve = dns.lookup, options = {}) {
  return (hostname, lookupArg, callback) => {
    const lookupOptions = typeof lookupArg === 'number' ? { family: lookupArg } : lookupArg || {};
    const allowPrivateTargets = options.allowPrivateTargets ?? env.allowPrivateTargets;

    resolve(hostname, { all: true, verbatim: true })
      .then((addresses) => {
        if (!addresses.length) {
          throw new Error('Monitor URL failed DNS resolution.');
        }

        if (!allowPrivateTargets && addresses.some(({ address }) => !isPublicAddress(address))) {
          throw new Error('Monitor URL resolved to a private or reserved IP address.');
        }

        const matchingAddresses = lookupOptions.family
          ? addresses.filter(({ family }) => family === lookupOptions.family)
          : addresses;
        if (!matchingAddresses.length) {
          throw new Error('Monitor URL has no addresses for the requested IP family.');
        }

        if (lookupOptions.all) {
          callback(null, matchingAddresses);
          return;
        }

        const [address] = matchingAddresses;
        callback(null, address.address, address.family);
      })
      .catch(callback);
  };
}

module.exports = {
  assertPublicHostname,
  createPublicLookup,
  isPublicAddress,
  isValidMonitorUrl,
  parseMonitorUrl,
};
