const crypto = require('crypto'); // this is needed for security functions in this file
const url = require('url'); // it purpose is to parse URLs in security-related methods
const path = require('path'); // Added for file path operations

// Enhanced Input Validator Class
class Validator {
  static sanitizeInput(input, type = 'string') {
    if (typeof input !== 'string') return input;

    switch (type) {
      case 'email':
        return input
          .toLowerCase()
          .trim()
          .replace(/[^a-zA-Z0-9@._-]/g, '');
      case 'html':
        return input.replace(/[<>\"'&]/g, (match) => {
          const map = {
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#x27;',
            '&': '&amp;',
          };
          return map[match];
        });
      case 'sql': // Even though no SQL, good practice
        return input.replace(/['";\\]/g, '');
      case 'filename':
        return input.replace(/[^a-zA-Z0-9._-]/g, '').substring(0, 255);
      case 'alphanumeric':
        return input.replace(/[^a-zA-Z0-9]/g, '');
      case 'url':
        try {
          const parsed = new URL(input);
          return parsed.href;
        } catch {
          return '';
        }
      default:
        return String(input).trim();
    }
  }

  static validateSchema(data, schema) {
    const errors = [];
    const sanitized = {};

    for (const [field, rules] of Object.entries(schema)) {
      const value = data[field];

      // Required field check
      if (
        rules.required &&
        (value === undefined || value === null || value === '')
      ) {
        errors.push(`${field} is required`);
        continue;
      }

      // Skip validation for optional empty fields
      if (
        !rules.required &&
        (value === undefined || value === null || value === '')
      ) {
        continue;
      }

      // Type validation
      if (rules.type && typeof value !== rules.type) {
        errors.push(`${field} must be ${rules.type}`);
        continue;
      }

      // Length validation
      if (rules.maxLength && value.length > rules.maxLength) {
        errors.push(`${field} must be less than ${rules.maxLength} characters`);
        continue;
      }

      if (rules.minLength && value.length < rules.minLength) {
        errors.push(`${field} must be at least ${rules.minLength} characters`);
        continue;
      }

      // Pattern validation (regex)
      if (rules.pattern && !rules.pattern.test(value)) {
        errors.push(`${field} format is invalid`);
        continue;
      }

      // Email validation
      if (rules.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors.push(`${field} must be a valid email`);
        continue;
      }

      // Sanitize and store
      sanitized[field] = rules.sanitize
        ? this.sanitizeInput(value, rules.sanitize)
        : value;
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized: errors.length === 0 ? sanitized : null,
    };
  }

  static validatePassword(password) {
    const errors = [];

    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      valid: errors.length === 0,
      errors,
      strength: this.calculatePasswordStrength(password),
    };
  }

  static calculatePasswordStrength(password) {
    let score = 0;

    if (password.length >= 8) score += 1;
    if (password.length >= 12) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 1;

    if (score <= 2) return 'weak';
    if (score <= 4) return 'medium';
    return 'strong';
  }
}

class Security {
  constructor(options = {}) {
    this.rateLimits = new Map();
    this.csrfTokens = new Map();
    this.sessionSecret =
      options.sessionSecret || crypto.randomBytes(32).toString('hex');
    this.rateLimit = options.rateLimit || {
      windowMs: 15 * 60 * 1000,
      max: 100,
      blockDurationMs: 60 * 1000, // cooldown period when limit is exceeded (default 60s)
    };
    // Ensure blockDurationMs exists even if a partial config is provided
    if (!this.rateLimit.blockDurationMs)
      this.rateLimit.blockDurationMs = 60 * 1000;

    // Track temporary blocks per IP
    this.rateLimitBlocks = new Map();
  }

  // Rate limiting middleware for api endpoints only eg: /api/* so if not api, skip
  rateLimitMiddleware(req, res, next) {
    // Apply rate limiting only to API endpoints to avoid throttling normal views
    if (!req.url.startsWith('/api/')) {
      return next();
    }

    const now = Date.now();

    // Prefer X-Forwarded-For when behind proxies, fall back to remote address
    const xff = req.headers && req.headers['x-forwarded-for'];
    const forwardedIp = Array.isArray(xff)
      ? xff[0]
      : (xff || '').split(',')[0].trim();
    const clientIp =
      forwardedIp ||
      (req.socket && req.socket.remoteAddress) ||
      (req.connection && req.connection.remoteAddress) ||
      'unknown';

    const windowMs = this.rateLimit.windowMs;
    const max = this.rateLimit.max;
    const blockDurationMs = this.rateLimit.blockDurationMs;

    const windowStart = now - windowMs;

    // If currently blocked, enforce cooldown with informative headers
    const blockedUntil = this.rateLimitBlocks.get(clientIp);
    if (blockedUntil && now < blockedUntil) {
      const retryAfterSec = Math.ceil((blockedUntil - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(retryAfterSec));
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Too many requests',
          retryAfterSeconds: retryAfterSec,
        }),
      );
      return;
    }
    // Cleanup expired block if any
    if (blockedUntil && now >= blockedUntil) {
      this.rateLimitBlocks.delete(clientIp);
    }

    // Clean old entries in current window for all IPs
    for (const [ip, requests] of this.rateLimits) {
      this.rateLimits.set(
        ip,
        requests.filter((time) => time > windowStart),
      );
    }

    const requests = (this.rateLimits.get(clientIp) || []).filter(
      (t) => t > windowStart,
    );
    this.rateLimits.set(clientIp, requests);

    // If over the limit, start cooldown block
    if (requests.length >= max) {
      const until = now + blockDurationMs;
      this.rateLimitBlocks.set(clientIp, until);

      const retryAfterSec = Math.ceil(blockDurationMs / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(retryAfterSec));
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Too many requests',
          retryAfterSeconds: retryAfterSec,
        }),
      );
      return;
    }

    // Record current request
    requests.push(now);
    this.rateLimits.set(clientIp, requests);

    // Helpful headers for clients
    const oldest = requests[0] || now;
    const resetMs = Math.max(0, windowMs - (now - oldest));
    const resetSec = Math.ceil(resetMs / 1000);
    const remaining = Math.max(0, max - requests.length);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetSec));

    next();
  }

  // CSRF protection
  generateCSRFToken() {
    const token = crypto.randomBytes(32).toString('hex');
    this.csrfTokens.set(token, Date.now() + 3600000); // 1 hour expiry
    return token;
  }

  validateCSRFToken(token) {
    const expiry = this.csrfTokens.get(token);
    if (!expiry || Date.now() > expiry) {
      this.csrfTokens.delete(token);
      return false;
    }
    return true;
  }

  // Input sanitization
  sanitizeInput(input, type = 'string') {
    if (typeof input !== 'string') return input;

    switch (type) {
      case 'html':
        return input
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;')
          .replace(/\//g, '&#x2F;');

      case 'sql':
        return input.replace(/['";\\]/g, '');

      case 'email':
        return input
          .toLowerCase()
          .trim()
          .replace(/[^a-zA-Z0-9@._-]/g, '');

      default:
        return input.trim();
    }
  }

  // Security headers middleware this is the function that adds security headers to HTTP responses
  securityHeaders(req, res, next) {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Enhanced CSP to allow Tailwind CSS CDN and inline styles
    // this is necessary for Tailwind CSS to function properly
    // any inline styles/scripts should be used cautiously
    /**
     * this Content Security Policy (CSP) allows:
     * - 'self' for default sources, ensuring resources are loaded from the same origin.
     * - 'unsafe-inline' for scripts and styles, which is necessary for Tailwind CSS to function properly.
     *   However, using 'unsafe-inline' can expose the application to XSS attacks, so it should be used cautiously.
     * - Specific trusted CDNs (cdn.tailwindcss.com, cdn.jsdelivr.net, unpkg.com) for loading external scripts and styles.
     * - Data URIs for fonts and images to allow embedding small resources directly within the HTML or CSS.
     * - HTTPS for images to ensure secure loading of image resources.
     * - WebSocket protocols (ws:, wss:) for real-time communication needs.
     * - you must ensure that any inline scripts or styles are safe and do not introduce vulnerabilities.
     * - for your production environment, consider using nonce-based or hash-based CSP for inline scripts/styles to enhance security.
     */
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://unpkg.com",
      "style-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://unpkg.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "connect-src 'self' ws: wss:",
    ].join('; ');

    res.setHeader('Content-Security-Policy', csp);
    next();
  }

  // Password hashing (simple implementation)
  hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto
      .pbkdf2Sync(password, salt, 10000, 64, 'sha512')
      .toString('hex');
    return `${salt}:${hash}`;
  }

  verifyPassword(password, storedHash) {
    const [salt, hash] = storedHash.split(':');
    const verifyHash = crypto
      .pbkdf2Sync(password, salt, 10000, 64, 'sha512')
      .toString('hex');
    return hash === verifyHash;
  }

  // JWT-like token generation (simplified)
  generateToken(payload) {
    const header = { alg: 'HS256', typ: 'JWT' };
    const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
      'base64url',
    );
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );

    const signature = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest('base64url');

    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }

  verifyToken(token) {
    try {
      const [header, payload, signature] = token.split('.');

      const expectedSignature = crypto
        .createHmac('sha256', this.sessionSecret)
        .update(`${header}.${payload}`)
        .digest('base64url');

      if (signature !== expectedSignature) {
        return null;
      }

      return JSON.parse(Buffer.from(payload, 'base64url').toString());
    } catch (error) {
      return null;
    }
  }

  // Static server management utilities
  static async checkPortAvailability(port, host = 'localhost') {
    return new Promise((resolve) => {
      const net = require('net');
      const tester = net.createServer();

      tester.once('error', () => {
        resolve(false); // Port is in use
      });

      tester.once('listening', () => {
        tester.close(() => {
          resolve(true); // Port is available
        });
      });

      tester.listen(port, host);
    });
  }

  static async findAvailablePort(
    startPort,
    endPort = startPort + 10,
    host = 'localhost',
  ) {
    for (let port = startPort; port <= endPort; port++) {
      const isAvailable = await this.checkPortAvailability(port, host);
      if (isAvailable) {
        return port;
      }
    }
    throw new Error(
      `No available ports found in range ${startPort}-${endPort}`,
    );
  }

  static async killProcessOnPort(port) {
    return new Promise((resolve, reject) => {
      const { exec } = require('child_process');

      // Find process using the port
      exec(`lsof -ti:${port}`, (error, stdout) => {
        if (error) {
          resolve(false); // No process found or command failed
          return;
        }

        const pids = stdout.trim().split('\n').filter(Boolean);

        if (pids.length === 0) {
          resolve(false);
          return;
        }

        // Kill the processes
        exec(`kill -9 ${pids.join(' ')}`, (killError) => {
          if (killError) {
            reject(new Error(`Failed to kill processes: ${killError.message}`));
          } else {
            console.log(`🔪 Killed ${pids.length} process(es) on port ${port}`);
            resolve(true);
          }
        });
      });
    });
  }

  static getProcessInfo() {
    return {
      pid: process.pid,
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      version: process.version,
      platform: process.platform,
      arch: process.arch,
      loadAverage: process.loadavg ? process.loadavg() : null,
    };
  }
}

// Enhanced Authentication System
class AuthSystem {
  constructor() {
    this.sessions = new Map();
    this.loginAttempts = new Map();
    this.blockedIPs = new Map();
    this.maxLoginAttempts = 5;
    this.lockoutDuration = 15 * 60 * 1000; // 15 minutes
    this.sessionTimeout = 24 * 60 * 60 * 1000; // 24 hours
  }

  async hashPassword(password, salt = null) {
    return new Promise((resolve, reject) => {
      salt = salt || crypto.randomBytes(16).toString('hex');
      crypto.pbkdf2(password, salt, 100000, 64, 'sha512', (err, derivedKey) => {
        if (err) reject(err);
        resolve({
          hash: derivedKey.toString('hex'),
          salt,
          algorithm: 'pbkdf2',
          iterations: 100000,
        });
      });
    });
  }

  async verifyPassword(password, storedData) {
    if (typeof storedData === 'string') {
      // Legacy format compatibility
      const [salt, hash] = storedData.split(':');
      const verifyHash = crypto
        .pbkdf2Sync(password, salt, 10000, 64, 'sha512')
        .toString('hex');
      return hash === verifyHash;
    }

    // New enhanced format
    const { hash, salt, iterations = 100000 } = storedData;
    return new Promise((resolve, reject) => {
      crypto.pbkdf2(
        password,
        salt,
        iterations,
        64,
        'sha512',
        (err, derivedKey) => {
          if (err) reject(err);
          resolve(derivedKey.toString('hex') === hash);
        },
      );
    });
  }

  checkRateLimit(ip, action = 'login') {
    const now = Date.now();
    const key = `${ip}:${action}`;

    // Check if IP is currently blocked
    const blocked = this.blockedIPs.get(ip);
    if (blocked && now < blocked) {
      const remainingTime = Math.ceil((blocked - now) / 1000);
      throw new Error(`IP blocked. Try again in ${remainingTime} seconds.`);
    }

    // Clean expired blocks
    if (blocked && now >= blocked) {
      this.blockedIPs.delete(ip);
    }

    // Get or initialize attempts
    const attempts = this.loginAttempts.get(key) || {
      count: 0,
      firstAttempt: now,
      lastAttempt: 0,
    };

    // Reset counter if window expired
    if (now - attempts.firstAttempt > this.lockoutDuration) {
      attempts.count = 0;
      attempts.firstAttempt = now;
    }

    // Check if limit exceeded
    if (attempts.count >= this.maxLoginAttempts) {
      this.blockedIPs.set(ip, now + this.lockoutDuration);
      throw new Error(
        `Too many ${action} attempts. IP blocked for 15 minutes.`,
      );
    }

    // Increment attempts
    attempts.count++;
    attempts.lastAttempt = now;
    this.loginAttempts.set(key, attempts);

    return {
      attemptsRemaining: this.maxLoginAttempts - attempts.count,
      resetTime: attempts.firstAttempt + this.lockoutDuration,
    };
  }

  createSession(userId, userInfo = {}) {
    const sessionId = crypto.randomBytes(32).toString('hex');
    const session = {
      id: sessionId,
      userId,
      userInfo,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      ipAddress: userInfo.ipAddress,
      userAgent: userInfo.userAgent,
    };

    this.sessions.set(sessionId, session);

    // Clean old sessions
    this.cleanExpiredSessions();

    return sessionId;
  }

  validateSession(sessionId, ipAddress = null) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return null;
    }

    const now = Date.now();

    // Check if session expired
    if (now - session.lastActivity > this.sessionTimeout) {
      this.sessions.delete(sessionId);
      return null;
    }

    // Optional IP validation (can be disabled for mobile users)
    if (ipAddress && session.ipAddress && session.ipAddress !== ipAddress) {
      console.warn(`Session IP mismatch: ${session.ipAddress} vs ${ipAddress}`);
      // You might want to invalidate session here for high-security applications
    }

    // Update last activity
    session.lastActivity = now;
    this.sessions.set(sessionId, session);

    return session;
  }

  destroySession(sessionId) {
    return this.sessions.delete(sessionId);
  }

  cleanExpiredSessions() {
    const now = Date.now();
    for (const [sessionId, session] of this.sessions) {
      if (now - session.lastActivity > this.sessionTimeout) {
        this.sessions.delete(sessionId);
      }
    }
  }

  getActiveSessions(userId) {
    const sessions = [];
    for (const [sessionId, session] of this.sessions) {
      if (session.userId === userId) {
        sessions.push({
          id: sessionId,
          createdAt: session.createdAt,
          lastActivity: session.lastActivity,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
        });
      }
    }
    return sessions;
  }
}

// File Upload Security Class
class FileUploadSecurity {
  static validateFile(file, options = {}) {
    const allowedTypes = options.allowedTypes || [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'text/plain',
      'text/csv',
      'application/pdf',
      'application/json',
    ];
    const maxSize = options.maxSize || 5 * 1024 * 1024; // 5MB default
    const allowedExtensions = options.allowedExtensions || [
      '.jpg',
      '.jpeg',
      '.png',
      '.gif',
      '.webp',
      '.txt',
      '.csv',
      '.pdf',
      '.json',
    ];
    const maxFilenameLength = options.maxFilenameLength || 255;

    // Validate file object
    if (!file || !file.name || !file.size) {
      throw new Error('Invalid file object');
    }

    // Check file size
    if (file.size > maxSize) {
      const sizeMB = (maxSize / (1024 * 1024)).toFixed(1);
      throw new Error(`File too large. Maximum size is ${sizeMB}MB`);
    }

    // Check filename length
    if (file.name.length > maxFilenameLength) {
      throw new Error(
        `Filename too long. Maximum ${maxFilenameLength} characters`,
      );
    }

    // Validate file extension
    const ext = path.extname(file.name).toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      throw new Error(
        `File extension '${ext}' not allowed. Allowed: ${allowedExtensions.join(
          ', ',
        )}`,
      );
    }

    // Validate MIME type (if available)
    if (file.type && !allowedTypes.includes(file.type.toLowerCase())) {
      throw new Error(`File type '${file.type}' not allowed`);
    }

    // Check for dangerous filenames
    const dangerousPatterns = [
      /\.\./, // Directory traversal
      /^\./, // Hidden files
      /\.(exe|bat|cmd|scr|pif|com|dll|vbs|js|jar|war)$/i, // Executable files
      /(script|javascript|vbscript)/i, // Script content
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(file.name)) {
        throw new Error('Filename contains dangerous patterns');
      }
    }

    return true;
  }

  static sanitizeFilename(filename) {
    return filename
      .replace(/[^a-zA-Z0-9._-]/g, '_') // Replace special chars with underscore
      .replace(/_{2,}/g, '_') // Replace multiple underscores with single
      .replace(/^_+|_+$/g, '') // Remove leading/trailing underscores
      .substring(0, 255); // Limit length
  }

  static generateSecureFilename(originalName, userId = null) {
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext);
    const sanitizedBase = this.sanitizeFilename(baseName);
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');

    let filename = `${timestamp}_${randomString}`;

    if (sanitizedBase) {
      filename = `${sanitizedBase}_${filename}`;
    }

    if (userId) {
      filename = `user${userId}_${filename}`;
    }

    return filename + ext;
  }

  static async scanFileContent(fileBuffer, filename) {
    // Basic content validation
    const suspicious = [
      // Script tags
      /<script[^>]*>.*?<\/script>/gi,
      // PHP tags
      /<\?php/gi,
      // Executable signatures
      /MZ\x90\x00/g, // PE executable
      /\x7fELF/g, // ELF executable
    ];

    const content = fileBuffer.toString(
      'utf8',
      0,
      Math.min(fileBuffer.length, 1024),
    );

    for (const pattern of suspicious) {
      if (pattern.test(content)) {
        throw new Error('File content contains suspicious patterns');
      }
    }

    return true;
  }
}

// Storage set local storage export
// Replaced with a Zustand-like store implementation
class Storage {
  // Minimal, dependency-free Zustand-style store
  // API:
  // - getState(): object
  // - setState(partial | (state) => partial, replace = false)
  // - subscribe(listener): () => unsubscribe
  // - subscribeWithSelector(selector, listener, equalityFn?)
  // - destroy()
  // Back-compat helpers:
  // - setItem(key, value)
  // - getItem(key)
  // - removeItem(key)
  // - clear()

  constructor(initialState = {}, options = {}) {
    this.state = { ...initialState };
    this.listeners = new Set();

    // options: { equals?, persist?: { key, storage, serialize?, deserialize? } }
    this.equals = options.equals || ((a, b) => a === b);

    this.persist = options.persist || null;
    if (this.persist && this.persist.key && this.persist.storage) {
      try {
        const raw = this.persist.storage.getItem(this.persist.key);
        if (raw) {
          const deserialize = this.persist.deserialize || JSON.parse;
          const restored = deserialize(raw);
          if (restored && typeof restored === 'object') {
            this.state = { ...this.state, ...restored };
          }
        }
      } catch (_) {
        // ignore persistence errors
      }
    }
  }

  getState = () => this.state;

  setState = (partial, replace = false) => {
    const prevState = this.state;
    const nextPartial =
      typeof partial === 'function' ? partial(prevState) : partial || {};

    const nextState = replace
      ? { ...(nextPartial || {}) }
      : { ...prevState, ...(nextPartial || {}) };

    // No change, avoid notifying
    if (nextState === prevState) return;

    this.state = nextState;

    // Persist if enabled
    if (this.persist && this.persist.key && this.persist.storage) {
      try {
        const serialize = this.persist.serialize || JSON.stringify;
        this.persist.storage.setItem(this.persist.key, serialize(this.state));
      } catch (_) {
        // ignore persistence errors
      }
    }

    // Notify subscribers
    for (const listener of this.listeners) {
      try {
        listener(this.state, prevState);
      } catch (_) {
        // ignore listener errors
      }
    }
  };

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  subscribeWithSelector = (selector, listener, equalityFn = this.equals) => {
    let prevSelected = selector(this.state);

    const interceptor = (state) => {
      const nextSelected = selector(state);
      if (!equalityFn(prevSelected, nextSelected)) {
        const prev = prevSelected;
        prevSelected = nextSelected;
        listener(nextSelected, prev);
      }
    };

    // Immediately notify with current selection
    try {
      listener(prevSelected, prevSelected);
    } catch (_) {}

    return this.subscribe(interceptor);
  };

  destroy = () => {
    this.listeners.clear();
  };

  // Back-compat with previous simple key/value API
  setItem = (key, value) => {
    this.setState({ [key]: value });
  };

  getItem = (key) => {
    return Object.prototype.hasOwnProperty.call(this.state, key)
      ? this.state[key]
      : null;
  };

  removeItem = (key) => {
    if (!Object.prototype.hasOwnProperty.call(this.state, key)) return;
    const { [key]: _removed, ...rest } = this.state;
    this.setState(rest, true);
  };

  clear = () => {
    this.setState({}, true);
  };
}

// Helper to create a Zustand-like store via an initializer
// Usage:
// const store = createStore((set, get) => ({
//   count: 0,
//   inc: () => set((s) => ({ count: s.count + 1 })),
// }));
function createStore(initializer, options = {}) {
  const storage = new Storage({}, options);

  const set = (partial, replace = false) => storage.setState(partial, replace);
  const get = () => storage.getState();

  const api = {
    setState: set,
    getState: get,
    subscribe: storage.subscribe,
    subscribeWithSelector: storage.subscribeWithSelector,
    destroy: storage.destroy,
  };

  // Initialize state from initializer
  const initialState = initializer(set, get, api);
  if (initialState && typeof initialState === 'object') {
    storage.setState(initialState, true);
  }

  return api;
}

Security.Storage = Storage;
Security.createStore = createStore;

module.exports = {
  Security,
  Validator,
  AuthSystem,
  FileUploadSecurity,
  Storage,
};

module.exports = Security;
