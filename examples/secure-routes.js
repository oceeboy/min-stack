/**
 * Example: Using Enhanced Security Features in Server Routes
 * This shows how to integrate the new security enhancements into your application
 */

// Example of enhanced authentication route with new security features
router.post(
  '/api/auth/register',
  // Input validation middleware
  security.validateInput({
    username: {
      required: true,
      type: 'string',
      minLength: 3,
      maxLength: 20,
      pattern: /^[a-zA-Z0-9_]+$/,
      sanitize: 'alphanumeric',
    },
    email: {
      required: true,
      type: 'string',
      email: true,
      sanitize: 'email',
    },
    password: {
      required: true,
      type: 'string',
      minLength: 8,
    },
  }),
  async (req, res) => {
    try {
      const { username, email, password } = req.body;

      // Validate password strength
      const passwordValidation = security.validator.validatePassword(password);
      if (!passwordValidation.valid) {
        return res.writeHead(400, { 'Content-Type': 'application/json' }).end(
          JSON.stringify({
            error: 'Password requirements not met',
            requirements: passwordValidation.errors,
          }),
        );
      }

      // Check if user already exists
      const users = db.collection('users');
      const existingUser =
        users.findOne({ username }) || users.findOne({ email });

      if (existingUser) {
        security.logSecurityEvent('registration_attempt_duplicate', {
          username,
          email,
          ip: req.connection.remoteAddress,
        });

        return res
          .writeHead(409, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ error: 'User already exists' }));
      }

      // Hash password with enhanced security
      const hashedPassword = await security.hashPasswordAsync(password);

      // Create user
      const user = users.insert({
        username,
        email,
        password: hashedPassword,
        createdAt: new Date().toISOString(),
        isActive: true,
        role: 'user',
      });

      // Create secure session
      const sessionId = security.createUserSession(
        user._id,
        {
          username: user.username,
          role: user.role,
        },
        req,
      );

      security.logSecurityEvent('user_registered', {
        userId: user._id,
        username: user.username,
      });

      res.writeHead(201, {
        'Content-Type': 'application/json',
        'Set-Cookie': `session=${sessionId}; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`,
      });
      res.end(
        JSON.stringify({
          success: true,
          user: {
            id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
          },
        }),
      );
    } catch (error) {
      security.logSecurityEvent('registration_error', {
        error: error.message,
        ip: req.connection.remoteAddress,
      });

      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Registration failed' }));
    }
  },
);

// Enhanced login route with rate limiting and security
router.post(
  '/api/auth/login',
  security.validateInput({
    username: { required: true, type: 'string', sanitize: 'string' },
    password: { required: true, type: 'string' },
  }),
  async (req, res) => {
    try {
      const { username, password } = req.body;
      const clientIp = req.connection.remoteAddress;

      // Check rate limiting for login attempts
      try {
        const rateLimitInfo = security.auth.checkRateLimit(clientIp, 'login');
        res.setHeader(
          'X-Login-Attempts-Remaining',
          rateLimitInfo.attemptsRemaining,
        );
      } catch (error) {
        return res
          .writeHead(429, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ error: error.message }));
      }

      // Find user
      const users = db.collection('users');
      const user =
        users.findOne({ username }) || users.findOne({ email: username });

      if (!user) {
        security.logSecurityEvent('login_attempt_invalid_user', {
          username,
          ip: clientIp,
        });

        return res
          .writeHead(401, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ error: 'Invalid credentials' }));
      }

      // Verify password
      const isValidPassword = await security.verifyPasswordAsync(
        password,
        user.password,
      );

      if (!isValidPassword) {
        security.logSecurityEvent('login_attempt_invalid_password', {
          userId: user._id,
          username: user.username,
          ip: clientIp,
        });

        return res
          .writeHead(401, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ error: 'Invalid credentials' }));
      }

      // Create secure session
      const sessionId = security.createUserSession(
        user._id,
        {
          username: user.username,
          role: user.role,
        },
        req,
      );

      security.logSecurityEvent('user_login_success', {
        userId: user._id,
        username: user.username,
      });

      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Set-Cookie': `session=${sessionId}; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`,
      });
      res.end(
        JSON.stringify({
          success: true,
          user: {
            id: user._id,
            username: user.username,
            email: user.email,
            role: user.role,
          },
        }),
      );
    } catch (error) {
      security.logSecurityEvent('login_error', {
        error: error.message,
        ip: req.connection.remoteAddress,
      });

      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Login failed' }));
    }
  },
);

// Security configuration endpoint
router.get('/api/security/config', (req, res) => {
  const config = {
    securityLevel: 'high',
    rateLimits: {
      general: { windowMs: 900000, max: 100 },
      endpoints: {
        login: { max: 5, windowMs: 900000 },
        register: { max: 3, windowMs: 3600000 },
        upload: { max: 10, windowMs: 60000 },
      },
    },
    fileUpload: {
      maxSize: '5MB',
      allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'text/plain'],
      allowedExtensions: ['.jpg', '.jpeg', '.png', '.gif', '.txt'],
    },
    passwordRequirements: {
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: true,
    },
  };

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(config));
});

module.exports = {
  // Export example middleware for reuse
  requireAuth: (security) => (req, res, next) => {
    const sessionId =
      req.headers.authorization?.replace('Bearer ', '') || req.cookies?.session;

    const session = security.validateUserSession(sessionId, req);
    if (!session) {
      return res
        .writeHead(401, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ error: 'Authentication required' }));
    }

    req.user = session;
    next();
  },

  requireRole: (role) => (req, res, next) => {
    if (!req.user || req.user.userInfo.role !== role) {
      return res
        .writeHead(403, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ error: `${role} access required` }));
    }
    next();
  },
};
