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

// Security class
class Security {
  constructor(options = {}) {
    this.rateLimits = new Map();
    this.csrfTokens = new Map();
    this.sessionSecret =
      options.sessionSecret || crypto.randomBytes(32).toString('hex');
    this.rateLimit = options.rateLimit || {
      windowMs: 15 * 60 * 1000,
      max: 100,
    };

    // Initialize new security components
    this.auth = new AuthSystem();
    this.validator = Validator;
    this.fileUpload = FileUploadSecurity;

    // Enhanced security options
    this.securityLevel = options.securityLevel || 'medium'; // low, medium, high
    this.enableSessionValidation = options.enableSessionValidation !== false;
    this.enableIPValidation = options.enableIPValidation || false;
    this.auditLog = [];
    this.maxAuditLogSize = options.maxAuditLogSize || 1000;
  }

  // Enhanced rate limiting with different limits per endpoint
  rateLimitMiddleware(req, res, next) {
    const clientIp =
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      req.headers['x-forwarded-for']?.split(',')[0] ||
      'unknown';
    const now = Date.now();
    const windowStart = now - this.rateLimit.windowMs;

    // Get endpoint-specific limits
    const endpoint = req.url.split('?')[0];
    const limits = this.getEndpointLimits(endpoint);

    // Clean old entries
    for (const [ip, requests] of this.rateLimits) {
      this.rateLimits.set(
        ip,
        requests.filter((time) => time > windowStart),
      );
    }

    // Check current IP
    const requests = this.rateLimits.get(clientIp) || [];

    if (requests.length >= limits.max) {
      this.logSecurityEvent('rate_limit_exceeded', {
        ip: clientIp,
        endpoint,
        requestCount: requests.length,
        userAgent: req.headers['user-agent'],
      });

      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': Math.ceil(this.rateLimit.windowMs / 1000),
      });
      res.end(
        JSON.stringify({
          error: 'Too many requests',
          retryAfter: Math.ceil(this.rateLimit.windowMs / 1000),
        }),
      );
      return;
    }

    // Add current request
    requests.push(now);
    this.rateLimits.set(clientIp, requests);

    // Add remaining requests to response headers
    res.setHeader('X-RateLimit-Limit', limits.max);
    res.setHeader('X-RateLimit-Remaining', limits.max - requests.length);
    res.setHeader(
      'X-RateLimit-Reset',
      Math.ceil((windowStart + this.rateLimit.windowMs) / 1000),
    );

    next();
  }

  // Get endpoint-specific rate limits
  getEndpointLimits(endpoint) {
    const strictLimits = {
      '/api/auth/login': { max: 5, windowMs: 15 * 60 * 1000 }, // 5 per 15 min
      '/api/auth/register': { max: 3, windowMs: 60 * 60 * 1000 }, // 3 per hour
      '/api/upload': { max: 10, windowMs: 60 * 1000 }, // 10 per minute
    };

    return strictLimits[endpoint] || this.rateLimit;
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

  // Enhanced input sanitization with audit logging
  sanitizeInput(input, type = 'string', options = {}) {
    if (typeof input !== 'string') return input;

    const originalInput = input;
    let sanitized;

    switch (type) {
      case 'html':
        sanitized = input
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;')
          .replace(/\//g, '&#x2F;');
        break;

      case 'sql':
        sanitized = input.replace(/['";\\]/g, '');
        break;

      case 'email':
        sanitized = input
          .toLowerCase()
          .trim()
          .replace(/[^a-zA-Z0-9@._-]/g, '');
        break;

      case 'strict':
        sanitized = input.replace(/[^a-zA-Z0-9\s]/g, '');
        break;

      default:
        sanitized = input.trim();
    }

    // Log potential security issues
    if (originalInput !== sanitized && options.logSanitization) {
      this.logSecurityEvent('input_sanitized', {
        type,
        original: originalInput.substring(0, 100),
        sanitized: sanitized.substring(0, 100),
        removed: originalInput.length - sanitized.length,
      });
    }

    return sanitized;
  }

  // Enhanced security headers with configurable CSP
  securityHeaders(req, res, next) {
    // Basic security headers
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Powered-By', ''); // Remove server fingerprinting

    // Security headers based on security level
    if (this.securityLevel === 'high') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains; preload',
      );
      res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    }

    // Enhanced CSP with nonce support
    const nonce = crypto.randomBytes(16).toString('base64');
    req.nonce = nonce; // Make available to templates

    const csp = this.buildCSP(nonce);
    res.setHeader('Content-Security-Policy', csp);

    next();
  }

  // Build Content Security Policy based on configuration
  buildCSP(nonce) {
    const baseCSP = [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://unpkg.com`,
      `style-src 'self' 'nonce-${nonce}' 'unsafe-inline' https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://unpkg.com`,
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "connect-src 'self' ws: wss:",
    ];

    if (this.securityLevel === 'high') {
      // Stricter CSP for high security
      baseCSP.push("object-src 'none'");
      baseCSP.push("base-uri 'self'");
      baseCSP.push("form-action 'self'");
    }

    return baseCSP.join('; ');
  }

  // Enhanced password hashing with async support
  async hashPasswordAsync(password) {
    return await this.auth.hashPassword(password);
  }

  async verifyPasswordAsync(password, storedHash) {
    return await this.auth.verifyPassword(password, storedHash);
  }

  // Session management
  createUserSession(userId, userInfo, req) {
    const sessionInfo = {
      ...userInfo,
      ipAddress: req.connection.remoteAddress || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    };

    const sessionId = this.auth.createSession(userId, sessionInfo);

    this.logSecurityEvent('session_created', {
      userId,
      sessionId: sessionId.substring(0, 8) + '...',
      ipAddress: sessionInfo.ipAddress,
    });

    return sessionId;
  }

  validateUserSession(sessionId, req) {
    const ipAddress = req.connection.remoteAddress || req.socket.remoteAddress;
    return this.auth.validateSession(
      sessionId,
      this.enableIPValidation ? ipAddress : null,
    );
  }

  // Audit logging
  logSecurityEvent(eventType, details = {}) {
    const event = {
      timestamp: new Date().toISOString(),
      type: eventType,
      details,
      severity: this.getEventSeverity(eventType),
    };

    this.auditLog.push(event);

    // Keep log size manageable
    if (this.auditLog.length > this.maxAuditLogSize) {
      this.auditLog.shift();
    }

    // Log high severity events to console
    if (event.severity === 'high') {
      console.warn(`[SECURITY] ${eventType}:`, details);
    }
  }

  getEventSeverity(eventType) {
    const highSeverity = [
      'rate_limit_exceeded',
      'suspicious_input_detected',
      'failed_authentication',
      'session_hijacking_attempt',
    ];

    const mediumSeverity = [
      'input_sanitized',
      'csrf_token_invalid',
      'file_upload_rejected',
    ];

    if (highSeverity.includes(eventType)) return 'high';
    if (mediumSeverity.includes(eventType)) return 'medium';
    return 'low';
  }

  // Get security audit report
  getSecurityReport(hours = 24) {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    const recentEvents = this.auditLog.filter(
      (event) => event.timestamp > since,
    );

    const summary = {
      totalEvents: recentEvents.length,
      highSeverity: recentEvents.filter((e) => e.severity === 'high').length,
      mediumSeverity: recentEvents.filter((e) => e.severity === 'medium')
        .length,
      lowSeverity: recentEvents.filter((e) => e.severity === 'low').length,
      eventTypes: {},
      timeRange: { since, until: new Date().toISOString() },
    };

    // Count events by type
    recentEvents.forEach((event) => {
      summary.eventTypes[event.type] =
        (summary.eventTypes[event.type] || 0) + 1;
    });

    return {
      summary,
      events: recentEvents.slice(-50), // Last 50 events
    };
  }

  // Input validation middleware
  validateInput(schema) {
    return (req, res, next) => {
      const validation = this.validator.validateSchema(req.body || {}, schema);

      if (!validation.valid) {
        this.logSecurityEvent('input_validation_failed', {
          errors: validation.errors,
          endpoint: req.url,
        });

        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Invalid input',
            details: validation.errors,
          }),
        );
        return;
      }

      // Replace req.body with sanitized data
      req.body = validation.sanitized;
      req.validationResult = validation;

      next();
    };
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
}

module.exports = { Security, Validator, AuthSystem, FileUploadSecurity };
