// Zero-dep JWT with jsonwebtoken-like API: HS256/384/512 and RS256
const crypto = require('crypto');

class JsonWebTokenError extends Error {
  constructor(message) {
    super(message);
    this.name = 'JsonWebTokenError';
  }
}
class TokenExpiredError extends JsonWebTokenError {
  constructor(message, expiredAt) {
    super(message);
    this.name = 'TokenExpiredError';
    this.expiredAt = expiredAt;
  }
}
class NotBeforeError extends JsonWebTokenError {
  constructor(message, date) {
    super(message);
    this.name = 'NotBeforeError';
    this.date = date;
  }
}

const ALG_TO_HASH = {
  HS256: 'sha256',
  HS384: 'sha384',
  HS512: 'sha512',
};
const ASYMM_ALGS = new Set(['RS256']);

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input));
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecodeToBuffer(b64url) {
  let str = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = str.length % 4;
  if (pad) str += '='.repeat(4 - pad);
  return Buffer.from(str, 'base64');
}

function parseTimespan(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val; // seconds
  if (typeof val !== 'string') throw new JsonWebTokenError('Invalid timespan');
  const m = val.trim().match(/^(\d+)\s*(ms|s|m|h|d)?$/i);
  if (!m) throw new JsonWebTokenError('Invalid timespan format');
  const n = parseInt(m[1], 10);
  const unit = (m[2] || 's').toLowerCase();
  switch (unit) {
    case 'ms':
      return Math.floor(n / 1000);
    case 's':
      return n;
    case 'm':
      return n * 60;
    case 'h':
      return n * 3600;
    case 'd':
      return n * 86400;
    default:
      throw new JsonWebTokenError('Unsupported timespan unit');
  }
}

function safeJsonParse(str, label) {
  try {
    return JSON.parse(str);
  } catch {
    throw new JsonWebTokenError(`Invalid ${label} JSON`);
  }
}

function timingSafeEqualStr(a, b) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function signWithAlg(alg, signingInput, key) {
  if (ALG_TO_HASH[alg]) {
    const hash = ALG_TO_HASH[alg];
    const sig = crypto.createHmac(hash, key).update(signingInput).digest();
    return base64UrlEncode(sig);
  }
  if (ASYMM_ALGS.has(alg)) {
    const nodeAlg = alg === 'RS256' ? 'RSA-SHA256' : null;
    if (!nodeAlg) throw new JsonWebTokenError(`Unsupported algorithm: ${alg}`);
    const sig = crypto.createSign(nodeAlg).update(signingInput).sign(key);
    return base64UrlEncode(sig);
  }
  throw new JsonWebTokenError(`Unsupported algorithm: ${alg}`);
}

function verifyWithAlg(alg, signingInput, signatureB64, key) {
  if (ALG_TO_HASH[alg]) {
    const expected = signWithAlg(alg, signingInput, key);
    return timingSafeEqualStr(expected, signatureB64);
  }
  if (ASYMM_ALGS.has(alg)) {
    const nodeAlg = alg === 'RS256' ? 'RSA-SHA256' : null;
    const verifier = crypto.createVerify(nodeAlg);
    verifier.update(signingInput);
    const sigBuf = base64UrlDecodeToBuffer(signatureB64);
    return verifier.verify(key, sigBuf);
  }
  throw new JsonWebTokenError(`Unsupported algorithm: ${alg}`);
}

function validateRegisteredClaims(payload, options = {}, now) {
  const {
    clockTolerance = 0,
    ignoreExpiration = false,
    ignoreNotBefore = false,
    issuer,
    subject,
    audience,
    jwtid,
    maxAge, // e.g. '7d' or seconds
  } = options;

  const tol = Number(clockTolerance) || 0;

  if (!ignoreNotBefore && payload.nbf !== undefined) {
    if (now + tol < payload.nbf) {
      const date = new Date(payload.nbf * 1000);
      throw new NotBeforeError('jwt not active', date);
    }
  }

  if (!ignoreExpiration && payload.exp !== undefined) {
    if (now - tol >= payload.exp) {
      const date = new Date(payload.exp * 1000);
      throw new TokenExpiredError('jwt expired', date);
    }
  }

  if (maxAge !== undefined) {
    if (payload.iat === undefined) {
      throw new JsonWebTokenError('maxAge specified but iat claim is missing');
    }
    const maxAgeSec = parseTimespan(maxAge);
    if (now - payload.iat - tol > maxAgeSec) {
      const date = new Date((payload.iat + maxAgeSec) * 1000);
      throw new TokenExpiredError('maxAge exceeded', date);
    }
  }

  if (issuer !== undefined) {
    const allowed = Array.isArray(issuer) ? issuer : [issuer];
    if (!allowed.includes(payload.iss)) {
      throw new JsonWebTokenError('invalid issuer');
    }
  }
  if (subject !== undefined && payload.sub !== subject) {
    throw new JsonWebTokenError('invalid subject');
  }
  if (audience !== undefined) {
    const required = Array.isArray(audience) ? audience : [audience];
    const audClaim = payload.aud;
    const ok = Array.isArray(audClaim)
      ? audClaim.some((a) => required.includes(a))
      : required.includes(audClaim);
    if (!ok) throw new JsonWebTokenError('invalid audience');
  }
  if (jwtid !== undefined && payload.jti !== jwtid) {
    throw new JsonWebTokenError('invalid jwtid');
  }
}

class JWT {
  constructor(secretOrKey, defaults = {}) {
    if (!secretOrKey) {
      throw new JsonWebTokenError('secretOrPrivateKey required');
    }
    this.key = secretOrKey;
    this.defaults = {
      algorithm: 'HS256',
      ...defaults,
    };
  }

  sign(payload, options = {}) {
    if (
      payload === null ||
      typeof payload !== 'object' ||
      Array.isArray(payload)
    ) {
      throw new JsonWebTokenError('payload must be an object');
    }

    const now = Math.floor(Date.now() / 1000);
    const {
      algorithm = this.defaults.algorithm || 'HS256',
      expiresIn,
      notBefore,
      audience,
      issuer,
      subject,
      jwtid,
      keyid,
      header = {},
      noTimestamp = false,
    } = options;

    const registered = { ...payload };

    if (!noTimestamp) registered.iat = now;
    if (expiresIn !== undefined)
      registered.exp = now + parseTimespan(expiresIn);
    if (notBefore !== undefined)
      registered.nbf = now + parseTimespan(notBefore);
    if (audience !== undefined) registered.aud = audience;
    if (issuer !== undefined) registered.iss = issuer;
    if (subject !== undefined) registered.sub = subject;
    if (jwtid !== undefined) registered.jti = jwtid;

    const headerObj = {
      alg: algorithm,
      typ: header.typ || 'JWT',
      ...(keyid ? { kid: keyid } : {}),
      ...header,
    };

    const encodedHeader = base64UrlEncode(JSON.stringify(headerObj));
    const encodedPayload = base64UrlEncode(JSON.stringify(registered));
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = signWithAlg(algorithm, signingInput, this.key);
    return `${signingInput}.${signature}`;
  }

  verify(token, options = {}) {
    if (typeof token !== 'string')
      throw new JsonWebTokenError('jwt must be a string');
    const parts = token.split('.');
    if (parts.length !== 3) throw new JsonWebTokenError('jwt malformed');

    const [h64, p64, s64] = parts;
    const header = safeJsonParse(
      base64UrlDecodeToBuffer(h64).toString('utf8'),
      'header',
    );
    const payload = safeJsonParse(
      base64UrlDecodeToBuffer(p64).toString('utf8'),
      'payload',
    );

    const {
      algorithms, // optional whitelist
      clockTimestamp, // seconds
      clockTolerance = 0,
      complete = false,
      ...claimChecks
    } = options;

    if (algorithms && !algorithms.includes(header.alg)) {
      throw new JsonWebTokenError('invalid algorithm');
    }

    const signingInput = `${h64}.${p64}`;
    const ok = verifyWithAlg(header.alg, signingInput, s64, this.key);
    // you might ask why not just: if (!verifyWithAlg(...)) ...
    /**
     * The reason is that verifyWithAlg may throw for unsupported algorithms,
     * and we want to make sure that such errors are not masked as signature
     * verification failures.
     * what is the signature verification failed?
     *
     */

    // if (!ok) throw new JsonWebTokenError('invalid signature'); // signature verification failed will use in production

    if (!ok) {
      // Handle signature verification failure
      console.error('Signature verification failed');
      return null;
    }

    const now = Math.floor(clockTimestamp || Date.now() / 1000);
    validateRegisteredClaims(
      payload,
      { clockTolerance, ...claimChecks },
      Math.floor(now),
    );

    return complete ? { header, payload, signature: s64 } : payload;
  }

  decode(token, options = {}) {
    if (typeof token !== 'string')
      throw new JsonWebTokenError('jwt must be a string');
    const parts = token.split('.');
    if (parts.length < 2) throw new JsonWebTokenError('jwt malformed');

    const [h64, p64, s64] = parts;
    const header = safeJsonParse(
      base64UrlDecodeToBuffer(h64).toString('utf8'),
      'header',
    );
    const payload = safeJsonParse(
      base64UrlDecodeToBuffer(p64).toString('utf8'),
      'payload',
    );

    return options.complete
      ? { header, payload, signature: s64 || null }
      : payload;
  }

  // Legacy helpers kept for backward compatibility
  base64UrlEncode(input) {
    return base64UrlEncode(input);
  }
  createSignature(signingInput) {
    const algorithm = this.defaults.algorithm || 'HS256';
    return signWithAlg(algorithm, signingInput, this.key);
  }
}

// Static convenience (jsonwebtoken-like)
JWT.sign = (payload, key, options) => new JWT(key).sign(payload, options);
JWT.verify = (token, key, options) => new JWT(key).verify(token, options);
JWT.decode = (token, options) => new JWT('unused').decode(token, options);

// Export errors for consumers
JWT.errors = { JsonWebTokenError, TokenExpiredError, NotBeforeError };

module.exports = JWT;
