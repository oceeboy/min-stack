const http = require('http');
const path = require('path');
const url = require('url');
const crypto = require('crypto');

// Import our custom framework modules
const Router = require('./core/router');
const TemplateEngine = require('./core/template-engine');
const Database = require('./core/database');
const { CronJob, CronPatterns } = require('./core/cron');
const TypeScriptCompiler = require('./core/typescript');
const Security = require('./core/security');
const { WebSocketServer } = require('./core/websocket');
const Monitor = require('./core/monitor');
const JWT = require('./core/jwt');

if (!process.env.JWT_SECRET) {
  console.warn(
    '[WARN] JWT_SECRET not set. Using ephemeral dev secret. Set JWT_SECRET in your environment for production.',
  );
  process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex'); // on any restart it changes so you can't rely on it JWT might return invalid signature because of this
}

const JWT_SECRET = process.env.JWT_SECRET || 'default_dev_secret';

// Initialize framework components
const router = new Router();
const templates = new TemplateEngine({ viewsDir: './views', cache: true });
const db = new Database({ type: 'file', dataDir: './data' });
const cron = new CronJob();
const typescript = new TypeScriptCompiler({ outDir: './dist' });
const security = new Security({ sessionSecret: process.env.SESSION_SECRET });
const monitor = new Monitor({ logFile: './logs/access.log' });
const jwt = new JWT(JWT_SECRET, { algorithm: 'HS512' });

// WebSocket server for real-time features
const wsServer = new WebSocketServer();

// Template rendering helper
function renderPage(title, content, posts = []) {
  const isDev = process.env.NODE_ENV === 'development';

  return `
    <!DOCTYPE html>
    <html lang="en" class="scroll-smooth">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        <meta name="description" content="Zero-dependency full-stack JavaScript framework with TypeScript, WebSockets, and more">
        
        <!-- Tailwind CSS CDN with fallback -->
        <script src="https://cdn.tailwindcss.com" onerror="this.onerror=null;this.src='https://unpkg.com/tailwindcss@latest/lib/tailwind.min.css';"></script>
        <script>
          // Enhanced Tailwind configuration
          window.tailwind = window.tailwind || {};
          tailwind.config = {
            darkMode: 'class',
            theme: {
              extend: {
                animation: {
                  'fadeInUp': 'fadeInUp 0.6s ease forwards',
                  'slideInRight': 'slideInRight 0.5s ease forwards',
                  'bounce': 'bounce 1s infinite',
                  'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                  'spin-slow': 'spin 3s linear infinite',
                },
                keyframes: {
                  fadeInUp: {
                    '0%': { opacity: '0', transform: 'translateY(20px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' }
                  },
                  slideInRight: {
                    '0%': { opacity: '0', transform: 'translateX(20px)' },
                    '100%': { opacity: '1', transform: 'translateX(0)' }
                  }
                },
                colors: {
                  'primary': {
                    50: '#eff6ff',
                    500: '#3b82f6',
                    600: '#2563eb',
                    700: '#1d4ed8',
                  }
                }
              }
            }
          }
        </script>
        <script>
          tailwind.config = {
            theme: {
              extend: {
                animation: {
                  'fadeInUp': 'fadeInUp 0.6s ease forwards',
                  'bounce': 'bounce 1s infinite',
                  'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
                }
              }
            }
          }
        </script>
        
        <!-- Custom Styles -->
        <link rel="stylesheet" href="/assets/css/style.css">
        
        <!-- Tailwind Custom Utilities -->
        <style>
          @layer utilities {
            .line-clamp-2 {
              display: -webkit-box;
              -webkit-line-clamp: 2;
              -webkit-box-orient: vertical;
              overflow: hidden;
            }
            .line-clamp-3 {
              display: -webkit-box;
              -webkit-line-clamp: 3;
              -webkit-box-orient: vertical;
              overflow: hidden;
            }
            @keyframes fadeInUp {
              from {
                opacity: 0;
                transform: translateY(30px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }
            .animate-fadeInUp {
              animation: fadeInUp 0.6s ease forwards;
            }
          }
        </style>
        
        <!-- Favicon -->
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🚀</text></svg>">
    </head>
    <body class="bg-gray-500 min-h-screen antialiased">
        <!-- Navigation Component -->
        <nav data-component="navigation" class="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-200 shadow-sm"></nav>
        
        <!-- Page Content -->
        <main class="">
           ${content}
        </main>
        
        <!-- Footer -->
        <footer class="bg-gray-900 text-white">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
                    <div>
                        <h3 class="text-2xl font-bold mb-4 flex items-center">
                            <span class="text-3xl mr-2">🚀</span>
                            MinStack
                        </h3>
                        <p class="text-gray-400 mb-6">Zero dependencies, maximum performance. Built for modern web development.</p>
                        <div class="flex space-x-4">
                            <div class="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg hover:bg-blue-500 transition-colors cursor-pointer">
                                G
                            </div>
                            <div class="w-10 h-10 bg-gray-700 rounded-lg flex items-center justify-center text-white font-bold text-lg hover:bg-gray-600 transition-colors cursor-pointer">
                                T
                            </div>
                        </div>
                    </div>
                    
                    <div>
                        <h4 class="text-lg font-semibold mb-4">Features</h4>
                        <ul class="space-y-2 text-gray-400">
                            <li><a href="#features" class="hover:text-white transition-colors">Router & Middleware</a></li>
                            <li><a href="#features" class="hover:text-white transition-colors">JSON Database</a></li>
                            <li><a href="#features" class="hover:text-white transition-colors">WebSocket Support</a></li>
                            <li><a href="#features" class="hover:text-white transition-colors">TypeScript Ready</a></li>
                        </ul>
                    </div>
                    
                    <div>
                        <h4 class="text-lg font-semibold mb-4">Resources</h4>
                        <ul class="space-y-2 text-gray-400">
                            <li><a href="/health" class="hover:text-white transition-colors">Health Check</a></li>
                            <li><a href="/metrics" class="hover:text-white transition-colors">Performance Metrics</a></li>
                            <li><a href="/admin" class="hover:text-white transition-colors">Admin Dashboard</a></li>
                            <li><a href="/chat" class="hover:text-white transition-colors">Live Chat Demo</a></li>
                            <li><a href="/test-tailwind" class="hover:text-white transition-colors">🎨 Tailwind Test</a></li>
                        </ul>
                    </div>
                </div>
                
                <div class="border-t border-gray-800 pt-8 text-center">
                    <div class="flex flex-col sm:flex-row justify-between items-center">
                        <p class="text-gray-500">
                            © ${new Date().getFullYear()} Min FullStack Framework. Built with ❤️ and zero dependencies.
                        </p>
                        <div class="mt-4 sm:mt-0 flex items-center space-x-4">
                            <span class="text-sm text-gray-500">Status:</span>
                            <div class="flex items-center space-x-2">
                                <div class="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                <span class="text-sm text-green-400">All systems operational</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </footer>

        <!-- Load Components -->
        <script src="/components/base.js"></script>
        <script src="/components/Navigation.js"></script>
        <script src="/components/PostCard.js"></script>
        
        <!-- Main App Script -->
        <script src="/assets/js/app.js"></script>
        
        ${
          isDev
            ? `
        <!-- Development Live Reload -->
        <script>
            console.log('🔧 Development mode active - Live reload enabled');
            
            // Enhanced live reload with better UX
            let reloadAttempts = 0;
            const maxReloadAttempts = 5;
            
            function connectLiveReload() {
                const ws = new WebSocket('ws://localhost:35730'); // Updated port
                
                ws.onopen = () => {
                    console.log('🔄 Live reload connected');
                    reloadAttempts = 0;
                    
                    // Show connection status
                    const status = document.createElement('div');
                    status.id = 'dev-status';
                    status.innerHTML = '🔧 DEV';
                    status.style.cssText = \`
                        position: fixed;
                        top: 10px;
                        right: 10px;
                        background: #10b981;
                        color: white;
                        padding: 4px 8px;
                        border-radius: 6px;
                        font-size: 12px;
                        font-weight: bold;
                        z-index: 10000;
                        font-family: monospace;
                    \`;
                    document.body.appendChild(status);
                };
                
                ws.onmessage = (event) => {
                    const data = JSON.parse(event.data);
                    console.log('🔄 File changed:', data.filename);
                    
                    if (data.type === 'reload') {
                        // Show reload notification
                        const notification = document.createElement('div');
                        notification.innerHTML = \`🔄 Reloading... (\${data.filename})\`;
                        notification.style.cssText = \`
                            position: fixed;
                            top: 50%;
                            left: 50%;
                            transform: translate(-50%, -50%);
                            background: rgba(0, 0, 0, 0.8);
                            color: white;
                            padding: 12px 24px;
                            border-radius: 8px;
                            font-family: monospace;
                            z-index: 10001;
                        \`;
                        document.body.appendChild(notification);
                        
                        setTimeout(() => {
                            window.location.reload();
                        }, 500);
                    }
                };
                
                ws.onclose = () => {
                    console.log('🔄 Live reload disconnected');
                    const status = document.getElementById('dev-status');
                    if (status) {
                        status.style.background = '#ef4444';
                        status.innerHTML = '🔌 DISCONNECTED';
                    }
                    
                    // Attempt reconnect
                    if (reloadAttempts < maxReloadAttempts) {
                        reloadAttempts++;
                        setTimeout(connectLiveReload, 2000);
                    }
                };
                
                ws.onerror = () => {
                    console.log('🔄 Live reload error');
                };
            }
            
            connectLiveReload();
        </script>
        `
            : ''
        }
    </body>
    </html>
  `;
}

// Security middleware (applied first)
router.use(security.securityHeaders.bind(security));

router.use(security.rateLimitMiddleware.bind(security));

// Monitoring middleware
router.use(monitor.trackRequest.bind(monitor));

// Middleware for request logging and performance
router.use((req, res, next) => {
  const start = process.hrtime();
  const timestamp = new Date().toISOString();

  res.on('finish', () => {
    const duration = process.hrtime(start);
    const milliseconds = (duration[0] * 1000 + duration[1] / 1e6).toFixed(2);
    console.log(
      `[${timestamp}] ${req.method} ${req.url} - ${res.statusCode} (${milliseconds}ms)`,
    );
  });

  next();
});

// Middleware for parsing request body
router.use((req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        req.body = JSON.parse(body);
      } catch (error) {
        req.body = {};
      }
      next();
    });
  } else {
    next();
  }
});

// Static file serving
router.static('/assets', './assets');
router.static('/dist', './dist');
router.static('/components', './components');

// API Routes
router.get('/api/posts', async (req, res) => {
  try {
    // Fetch from external API
    const posts = await fetchPosts();

    // Store in database
    const postsCollection = db.collection('posts');
    posts.forEach((post) => {
      const existing = postsCollection.findOne({ externalId: post.id });
      if (!existing) {
        postsCollection.insert({ ...post, externalId: post.id });
      }
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(posts));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Failed to fetch posts' }));
  }
});

router.post('/api/posts', (req, res) => {
  const postsCollection = db.collection('posts');
  const post = postsCollection.insert(req.body);

  res.writeHead(201, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(post));
});

router.get('/api/posts/:id', (req, res) => {
  const postsCollection = db.collection('posts');
  const post = postsCollection.findById(req.params.id);

  if (post) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(post));
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Post not found' }));
  }
});

// Health and monitoring endpoints
router.get('/health', (req, res) => {
  const health = monitor.getHealthStatus();
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(health));
});

router.get('/metrics', (req, res) => {
  const metrics = monitor.getMetrics();
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(metrics));
});

router.get('/api/report', (req, res) => {
  const days = parseInt(req.query.days) || 1;
  const report = monitor.generateReport(days);
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(report));
});

// Authentication endpoints demo
router.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};

  if (username === 'admin' && password === 'password') {
    const user = {
      _id: '123',
      username: 'admin',
      email: 'admin@example.com',
      role: 'admin',
    };
    let token;
    try {
      token = jwt.sign(
        { uid: user._id, role: user.role },
        { expiresIn: '2h', issuer: 'minfs', audience: 'web' },
      );
    } catch (e) {
      console.error('[JWT Sign Error]', e.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Token generation failed' }));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ token, user }));
  }

  res.writeHead(401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Invalid credentials' }));
});

// the /api/auth/verify route
router.get('/api/auth/verify', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ valid: false, error: 'Missing token' }));
  }

  try {
    const payload = jwt.verify(token, {
      algorithms: ['HS512'],
      issuer: 'minfs',
      audience: 'web',
      clockTolerance: 5,
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ valid: true, user: payload }));
  } catch (e) {
    const status = e.name === 'TokenExpiredError' ? 401 : 400;
    res.writeHead(status, { 'Content-Type': 'application/json' });
    return res.end(
      JSON.stringify({
        valid: false,
        error: e.message,
        expiredAt: e.expiredAt || null,
        notBefore: e.date || null,
      }),
    );
  }
});

// WebSocket chat/real-time endpoint
router.get('/chat', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Real-time Chat - Min FullStack</title>
        <script src="https://cdn.tailwindcss.com" onerror="this.onerror=null;this.src='https://unpkg.com/tailwindcss@latest/lib/tailwind.min.css';"></script>
        <script>
          window.tailwind = window.tailwind || {};
          tailwind.config = {
            darkMode: 'class',
            theme: {
              extend: {
                animation: {
                  'fadeInUp': 'fadeInUp 0.6s ease forwards',
                  'slideInRight': 'slideInRight 0.5s ease forwards',
                  'bounce': 'bounce 1s infinite',
                  'pulse': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                }
              }
            }
          }
        </script>
    </head>
    <body class="bg-gray-100 min-h-screen">
        <div class="container mx-auto px-4 py-8 max-w-4xl">
            <div class="bg-white rounded-lg shadow-lg overflow-hidden">
                <div class="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
                    <h1 class="text-2xl font-bold flex items-center">
                        � Real-time Chat
                        <span id="connectionStatus" class="ml-4 px-2 py-1 text-xs bg-green-500 rounded-full">Connected</span>
                    </h1>
                    <p class="text-blue-100 mt-2">Powered by WebSocket technology</p>
                </div>
                
                <div class="flex flex-col h-96">
                    <div id="messages" class="flex-1 p-6 overflow-y-auto bg-gray-50 space-y-3">
                        <div class="text-center text-gray-500 text-sm">
                            Welcome to the chat! Start typing to send messages.
                        </div>
                    </div>
                    
                    <div class="p-4 bg-white border-t border-gray-200">
                        <div class="flex space-x-3">
                            <input 
                                type="text" 
                                id="messageInput" 
                                placeholder="Type your message..." 
                                class="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                onkeypress="handleKeyPress(event)"
                            >
                            <button 
                                onclick="sendMessage()" 
                                class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
                            >
                                Send
                            </button>
                        </div>
                        <div class="flex items-center justify-between mt-3 text-xs text-gray-500">
                            <span id="typingIndicator"></span>
                            <span id="messageCount">0 messages</span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="mt-6 text-center">
                <a href="/" class="text-blue-600 hover:text-blue-800 font-medium">← Back to Home</a>
            </div>
        </div>
        
        <script>
            let ws;
            let messageCount = 0;
            let reconnectAttempts = 0;
            const maxReconnectAttempts = 5;
            
            function connectWebSocket() {
                try {
                    ws = new WebSocket('ws://localhost:35730');
                    
                    ws.onopen = () => {
                        console.log('WebSocket connected');
                        updateConnectionStatus('Connected', 'green');
                        reconnectAttempts = 0;
                    };
                    
                    ws.onmessage = (event) => {
                        try {
                            const message = JSON.parse(event.data);
                            addMessage(message.user, message.text, message.timestamp);
                        } catch (error) {
                            console.error('Error parsing message:', error);
                        }
                    };
                    
                    ws.onclose = () => {
                        console.log('WebSocket disconnected');
                        updateConnectionStatus('Disconnected', 'red');
                        attemptReconnect();
                    };
                    
                    ws.onerror = (error) => {
                        console.error('WebSocket error:', error);
                        updateConnectionStatus('Error', 'red');
                    };
                } catch (error) {
                    console.error('Failed to connect WebSocket:', error);
                    updateConnectionStatus('Failed', 'red');
                }
            }
            
            function attemptReconnect() {
                if (reconnectAttempts < maxReconnectAttempts) {
                    reconnectAttempts++;
                    updateConnectionStatus(\`Reconnecting (\${reconnectAttempts}/\${maxReconnectAttempts})\`, 'yellow');
                    setTimeout(connectWebSocket, 2000 * reconnectAttempts);
                } else {
                    updateConnectionStatus('Connection Lost', 'red');
                }
            }
            
            function updateConnectionStatus(status, color) {
                const statusElement = document.getElementById('connectionStatus');
                statusElement.textContent = status;
                statusElement.className = \`ml-4 px-2 py-1 text-xs rounded-full bg-\${color}-500\`;
            }
            
            function sendMessage() {
                const input = document.getElementById('messageInput');
                const message = input.value.trim();
                
                if (message && ws && ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                        user: 'User',
                        text: message,
                        timestamp: new Date().toISOString()
                    }));
                    input.value = '';
                } else if (!ws || ws.readyState !== WebSocket.OPEN) {
                    addSystemMessage('Connection lost. Trying to reconnect...');
                    connectWebSocket();
                }
            }
            
            function handleKeyPress(event) {
                if (event.key === 'Enter') {
                    sendMessage();
                }
            }
            
            function addMessage(user, text, timestamp) {
                const messages = document.getElementById('messages');
                const messageDiv = document.createElement('div');
                const time = new Date(timestamp).toLocaleTimeString();
                
                messageDiv.className = 'flex items-start space-x-3';
                messageDiv.innerHTML = \`
                    <div class="flex-shrink-0 w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        \${user.charAt(0).toUpperCase()}
                    </div>
                    <div class="flex-1">
                        <div class="flex items-center space-x-2">
                            <span class="font-medium text-gray-900">\${escapeHtml(user)}</span>
                            <span class="text-xs text-gray-500">\${time}</span>
                        </div>
                        <div class="mt-1 text-gray-700">\${escapeHtml(text)}</div>
                    </div>
                \`;
                
                messages.appendChild(messageDiv);
                messages.scrollTop = messages.scrollHeight;
                
                messageCount++;
                document.getElementById('messageCount').textContent = \`\${messageCount} message\${messageCount !== 1 ? 's' : ''}\`;
            }
            
            function addSystemMessage(text) {
                const messages = document.getElementById('messages');
                const messageDiv = document.createElement('div');
                
                messageDiv.className = 'text-center text-gray-500 text-sm italic py-2';
                messageDiv.textContent = text;
                
                messages.appendChild(messageDiv);
                messages.scrollTop = messages.scrollHeight;
            }
            
            function escapeHtml(text) {
                const div = document.createElement('div');
                div.textContent = text;
                return div.innerHTML;
            }
            
            // Initialize WebSocket connection
            connectWebSocket();
            
            // Focus input on page load
            document.getElementById('messageInput').focus();
        </script>
    </body>
    </html>
  `;

  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
});

// Web Routes with Template Engine
router.get('/', (req, res) => {
  const postsCollection = db.collection('posts');
  const posts = postsCollection.all().slice(0, 10); // Get first 10 posts

  const html = renderPage(
    'Home | Min FullStack Framework',
    `
        <!-- Hero Section -->
        <div class="bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-800 text-white relative overflow-hidden">
            <div class="absolute inset-0 bg-black opacity-10"></div>
            <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div class="text-center">
                    <div class="animate-bounce mb-6">
                        <span class="text-6xl md:text-8xl">🚀</span>
                    </div>
                    <h1 class="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-white to-blue-100 bg-clip-text text-transparent">
                        Min FullStack Framework
                    </h1>
                    <p class="text-xl md:text-2xl opacity-90 max-w-3xl mx-auto mb-8">
                        Zero dependencies, maximum performance. Build modern web apps with TypeScript, WebSockets, and more.
                    </p>
                    <div class="flex flex-col sm:flex-row gap-4 justify-center">
                        <button onclick="scrollToFeatures()" class="bg-white text-blue-600 px-8 py-4 rounded-xl font-semibold hover:bg-gray-100 transform hover:scale-105 transition-all duration-200 shadow-lg">
                            ✨ Explore Features
                        </button>
                        <button onclick="window.open('/admin', '_blank')" class="border-2 border-white text-white px-8 py-4 rounded-xl font-semibold hover:bg-white hover:text-blue-600 transform hover:scale-105 transition-all duration-200">
                            🔧 Admin Dashboard
                        </button>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Quick Stats -->
        <div class="bg-white border-b border-gray-200">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                    <div class="stats-item" data-stats="zero">
                        <div class="text-3xl font-bold text-blue-600 mb-2">0</div>
                        <div class="text-sm text-gray-600">Dependencies</div>
                    </div>
                    <div class="stats-item" data-stats="features">
                        <div class="text-3xl font-bold text-green-600 mb-2">10+</div>
                        <div class="text-sm text-gray-600">Core Features</div>
                    </div>
                    <div class="stats-item" data-stats="perf">
                        <div class="text-3xl font-bold text-purple-600 mb-2">&lt;5ms</div>
                        <div class="text-sm text-gray-600">Response Time</div>
                    </div>
                    <div class="stats-item" data-stats="size">
                        <div class="text-3xl font-bold text-orange-600 mb-2">~100KB</div>
                        <div class="text-sm text-gray-600">Total Size</div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Features Section -->
        <div id="features" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div class="text-center mb-16">
                <h2 class="text-4xl font-bold text-gray-900 mb-4">⚡ Built for Speed</h2>
                <p class="text-xl text-gray-600 max-w-3xl mx-auto">Everything you need to build production-ready applications without the bloat</p>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-blue-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">🔧</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">Express-like Router</h3>
                        <p class="text-gray-600 mb-4">Powerful routing with middleware, parameters, and nested routes</p>
                        <div class="text-sm text-blue-600">✓ Middleware support ✓ URL parameters ✓ Route guards</div>
                    </div>
                </div>
                
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-green-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">🗄️</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">JSON Database</h3>
                        <p class="text-gray-600 mb-4">MongoDB-like API with file-based storage, no setup required</p>
                        <div class="text-sm text-green-600">✓ Collections ✓ Indexing ✓ Queries ✓ Transactions</div>
                    </div>
                </div>
                
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-purple-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">🌐</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">Real-time WebSockets</h3>
                        <p class="text-gray-600 mb-4">Built-in WebSocket server for live features and notifications</p>
                        <div class="text-sm text-purple-600">✓ Auto-reconnect ✓ Broadcasting ✓ Room management</div>
                    </div>
                </div>
                
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-red-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">🔒</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">Enterprise Security</h3>
                        <p class="text-gray-600 mb-4">Rate limiting, CSRF protection, JWT tokens, and secure headers</p>
                        <div class="text-sm text-red-600">✓ Rate limiting ✓ CSRF ✓ JWT ✓ Encryption</div>
                    </div>
                </div>
                
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-indigo-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">📊</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">Performance Monitor</h3>
                        <p class="text-gray-600 mb-4">Real-time metrics, health checks, and error tracking</p>
                        <div class="text-sm text-indigo-600">✓ Metrics ✓ Health checks ✓ Error tracking</div>
                    </div>
                </div>
                
                <div class="feature-card group">
                    <div class="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-yellow-200 transition-all duration-300 transform hover:-translate-y-1">
                        <div class="text-5xl mb-6 group-hover:scale-110 transition-transform duration-300">🔷</div>
                        <h3 class="text-xl font-semibold text-gray-900 mb-3">Native TypeScript</h3>
                        <p class="text-gray-600 mb-4">Built-in TypeScript compiler with hot reload during development</p>
                        <div class="text-sm text-yellow-600">✓ Zero config ✓ Hot reload ✓ Type checking</div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Live Demo Section -->
        <div class="bg-gradient-to-r from-gray-50 to-blue-50">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div class="text-center mb-16">
                    <h2 class="text-4xl font-bold text-gray-900 mb-4">🎯 See It In Action</h2>
                    <p class="text-xl text-gray-600">Try the live features right now</p>
                </div>
                
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-12">
                    <div class="bg-white rounded-2xl shadow-lg p-8">
                        <h3 class="text-2xl font-semibold mb-6 flex items-center">
                            💬 <span class="ml-3">Live Chat Demo</span>
                        </h3>
                        <div class="space-y-4">
                            <button onclick="window.open('/chat', '_blank')" class="w-full bg-blue-600 text-white px-6 py-4 rounded-xl font-semibold hover:bg-blue-700 transition-colors">
                                Open Live Chat →
                            </button>
                            <p class="text-sm text-gray-600">Real-time WebSocket communication with auto-reconnection</p>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-2xl shadow-lg p-8">
                        <h3 class="text-2xl font-semibold mb-6 flex items-center">
                            📊 <span class="ml-3">Admin Dashboard</span>
                        </h3>
                        <div class="space-y-4">
                            <button onclick="window.open('/admin', '_blank')" class="w-full bg-green-600 text-white px-6 py-4 rounded-xl font-semibold hover:bg-green-700 transition-colors">
                                View Dashboard →
                            </button>
                            <p class="text-sm text-gray-600">Monitor performance, view database, and manage content</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Posts Section -->
        <div class="bg-white">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div class="text-center mb-16">
                    <h2 class="text-4xl font-bold text-gray-900 mb-4">📝 Recent Posts</h2>
                    <p class="text-xl text-gray-600">Content loaded from our JSON database</p>
                </div>
                
                <div class="posts-container" id="posts-container">
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        ${posts
                          .map(
                            (post) => `
                            <div data-component="post-card" 
                                 data-prop-post='${JSON.stringify(post)}' 
                                 class="transform hover:scale-105 transition-transform duration-200">
                            </div>
                        `,
                          )
                          .join('')}
                    </div>
                </div>
                
                <div class="text-center mt-12">
                    <button id="loadMoreBtn" class="bg-blue-600 text-white px-8 py-4 rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-lg">
                        Load More Posts
                    </button>
                </div>
            </div>
        </div>

        <script>
            // Smooth scroll to features
            function scrollToFeatures() {
                document.getElementById('features').scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start' 
                });
            }

            // Animate stats on scroll
            const observerOptions = {
                threshold: 0.5,
                rootMargin: '0px 0px -50px 0px'
            };

            const statsObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.style.animation = 'fadeInUp 0.6s ease forwards';
                    }
                });
            }, observerOptions);

            document.querySelectorAll('.stats-item, .feature-card').forEach(el => {
                statsObserver.observe(el);
            });
        </script>
  `,
    posts,
  );

  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
});

router.get('/admin', (req, res) => {
  const postsCollection = db.collection('posts');
  const posts = postsCollection.all();
  const cronJobs = cron.list();

  const html = renderPage(
    'Admin Dashboard | Min FullStack Framework',
    `
    <div class="min-h-screen bg-gray-100">
      <div class="bg-white shadow-sm border-b border-gray-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div class="flex items-center justify-between">
            <h1 class="text-3xl font-bold text-gray-900 flex items-center">
              📊 <span class="ml-3">Admin Dashboard</span>
            </h1>
            <a href="/" class="text-blue-600 hover:text-blue-800 font-medium">
              ← Back to Home
            </a>
          </div>
        </div>
      </div>
      
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <!-- Stats Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex items-center">
              <div class="flex-shrink-0">
                <div class="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                  <span class="text-white font-bold">📝</span>
                </div>
              </div>
              <div class="ml-4">
                <p class="text-sm font-medium text-gray-600">Total Posts</p>
                <p class="text-2xl font-bold text-gray-900">${posts.length}</p>
              </div>
            </div>
          </div>
          
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex items-center">
              <div class="flex-shrink-0">
                <div class="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                  <span class="text-white font-bold">⏰</span>
                </div>
              </div>
              <div class="ml-4">
                <p class="text-sm font-medium text-gray-600">Cron Jobs</p>
                <p class="text-2xl font-bold text-gray-900">${
                  cronJobs.length
                }</p>
              </div>
            </div>
          </div>
          
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex items-center">
              <div class="flex-shrink-0">
                <div class="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center">
                  <span class="text-white font-bold">🔒</span>
                </div>
              </div>
              <div class="ml-4">
                <p class="text-sm font-medium text-gray-600">Security</p>
                <p class="text-sm font-bold text-green-600">✓ Active</p>
              </div>
            </div>
          </div>
          
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex items-center">
              <div class="flex-shrink-0">
                <div class="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                  <span class="text-white font-bold">📊</span>
                </div>
              </div>
              <div class="ml-4">
                <p class="text-sm font-medium text-gray-600">Monitoring</p>
                <p class="text-sm font-bold text-green-600">✓ Online</p>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Cron Jobs Section -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 mb-8">
          <div class="px-6 py-4 border-b border-gray-200">
            <h2 class="text-xl font-semibold text-gray-900">Scheduled Jobs</h2>
          </div>
          <div class="p-6">
            ${
              cronJobs.length > 0
                ? `
                <div class="space-y-4">
                  ${cronJobs
                    .map(
                      (job) => `
                    <div class="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                      <div class="flex items-center justify-between">
                        <div class="flex-1">
                          <h3 class="text-lg font-medium text-gray-900">${
                            job.name
                          }</h3>
                          <p class="text-sm text-gray-600 mt-1">Pattern: <code class="bg-gray-100 px-2 py-1 rounded text-xs">${
                            job.pattern
                          }</code></p>
                          <p class="text-sm text-gray-600 mt-1">
                            Last Run: ${
                              job.lastRun
                                ? new Date(job.lastRun).toLocaleString()
                                : 'Never'
                            }
                          </p>
                        </div>
                        <div class="flex items-center">
                          ${
                            job.enabled
                              ? '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">✅ Enabled</span>'
                              : '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">❌ Disabled</span>'
                          }
                        </div>
                      </div>
                    </div>
                  `,
                    )
                    .join('')}
                </div>
                `
                : '<p class="text-gray-500 text-center py-8">No cron jobs scheduled</p>'
            }
          </div>
        </div>
        
        <!-- Quick Actions -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200">
          <div class="px-6 py-4 border-b border-gray-200">
            <h2 class="text-xl font-semibold text-gray-900">Quick Actions</h2>
          </div>
          <div class="p-6">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <a href="/health" class="block bg-blue-50 hover:bg-blue-100 rounded-lg p-4 text-center transition-colors">
                <div class="text-2xl mb-2">❤️</div>
                <div class="text-sm font-medium text-blue-900">Health Check</div>
              </a>
              <a href="/metrics" class="block bg-green-50 hover:bg-green-100 rounded-lg p-4 text-center transition-colors">
                <div class="text-2xl mb-2">📈</div>
                <div class="text-sm font-medium text-green-900">Metrics</div>
              </a>
              <a href="/api/posts" class="block bg-purple-50 hover:bg-purple-100 rounded-lg p-4 text-center transition-colors">
                <div class="text-2xl mb-2">📝</div>
                <div class="text-sm font-medium text-purple-900">View Posts API</div>
              </a>
              <a href="/test-tailwind" class="block bg-pink-50 hover:bg-pink-100 rounded-lg p-4 text-center transition-colors">
                <div class="text-2xl mb-2">🎨</div>
                <div class="text-sm font-medium text-pink-900">Test Tailwind</div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
  );

  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
});

// Tailwind CSS test page
router.get('/test-tailwind', (req, res) => {
  const html = renderPage(
    'Tailwind CSS Test',
    `
    <div class="min-h-screen bg-gradient-to-br from-purple-400 via-pink-500 to-red-500">
      <div class="container mx-auto px-4 py-8">
        <div class="bg-white rounded-xl shadow-2xl p-8 max-w-4xl mx-auto">
          <h1 class="text-4xl font-bold text-center mb-8 text-gray-800 animate-fadeInUp">
            🎨 Tailwind CSS Test Suite
          </h1>
          
          <!-- Grid Layout Test -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div class="bg-blue-500 text-white p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow duration-300">
              <h3 class="text-xl font-semibold mb-2">Grid Item 1</h3>
              <p class="text-blue-100">Testing responsive grid layout</p>
            </div>
            <div class="bg-green-500 text-white p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow duration-300">
              <h3 class="text-xl font-semibold mb-2">Grid Item 2</h3>
              <p class="text-green-100">Colors and transitions</p>
            </div>
            <div class="bg-purple-500 text-white p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow duration-300">
              <h3 class="text-xl font-semibold mb-2">Grid Item 3</h3>
              <p class="text-purple-100">Shadow effects</p>
            </div>
          </div>
          
          <!-- Animation Tests -->
          <div class="mb-8">
            <h2 class="text-2xl font-bold mb-4 text-gray-800">Animation Tests</h2>
            <div class="flex flex-wrap gap-4">
              <div class="bg-yellow-400 p-4 rounded-lg animate-bounce">
                <span class="font-semibold">Bounce</span>
              </div>
              <div class="bg-blue-400 p-4 rounded-lg animate-pulse">
                <span class="font-semibold text-white">Pulse</span>
              </div>
              <div class="bg-red-400 p-4 rounded-lg animate-spin-slow">
                <span class="font-semibold text-white">Spin Slow</span>
              </div>
              <div class="bg-indigo-400 p-4 rounded-lg animate-fadeInUp">
                <span class="font-semibold text-white">Fade In Up</span>
              </div>
            </div>
          </div>
          
          <!-- Interactive Components -->
          <div class="mb-8">
            <h2 class="text-2xl font-bold mb-4 text-gray-800">Interactive Components</h2>
            <div class="space-y-4">
              <button class="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors duration-200 shadow-lg hover:shadow-xl transform hover:scale-105">
                Custom Primary Button
              </button>
              <div class="bg-gradient-to-r from-cyan-500 to-blue-500 text-white p-4 rounded-lg">
                <p class="font-semibold">Gradient Background Test</p>
              </div>
            </div>
          </div>
          
          <!-- Typography Test -->
          <div class="mb-8">
            <h2 class="text-2xl font-bold mb-4 text-gray-800">Typography Tests</h2>
            <div class="space-y-2">
              <p class="text-xs text-gray-500">Extra Small Text (text-xs)</p>
              <p class="text-sm text-gray-600">Small Text (text-sm)</p>
              <p class="text-base text-gray-700">Base Text (text-base)</p>
              <p class="text-lg text-gray-800">Large Text (text-lg)</p>
              <p class="text-xl font-semibold text-gray-900">Extra Large Text (text-xl)</p>
              <p class="text-2xl font-bold text-primary-600">2XL Bold Primary (text-2xl)</p>
            </div>
          </div>
          
          <!-- Status Indicator -->
          <div class="text-center mt-8">
            <div class="inline-flex items-center space-x-2 bg-green-100 text-green-800 px-4 py-2 rounded-full">
              <div class="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span class="font-semibold">✅ Tailwind CSS is working perfectly!</span>
            </div>
            <div class="mt-4">
              <a href="/" class="text-primary-600 hover:text-primary-700 font-medium underline">
                ← Back to Home
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
  );

  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
});

// API tests endpoint
router.get('/api/tests', (req, res) => {
  const tests = [
    { id: 1, name: 'Test 1', status: 'passed' },
    { id: 2, name: 'Test 2', status: 'failed' },
    { id: 3, name: 'Test 3', status: 'passed' },
  ];

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(tests));
});

// Utility function to fetch posts (using the original function logic)
function fetchPosts() {
  const posts = [
    {
      title: 'Sample Post',
      body: 'This is a sample post body.',
      _created: Date.now(),
    },
  ];
  return posts;
}

// Setup cron jobs
cron.schedule('sync-posts', CronPatterns.HOURLY, async () => {
  console.log('Syncing posts from external API...');
  try {
    const posts = await fetchPosts();
    const postsCollection = db.collection('posts');

    let newPosts = 0;
    posts.forEach((post) => {
      const existing = postsCollection.findOne({ externalId: post.id });
      if (!existing) {
        postsCollection.insert({ ...post, externalId: post.id });
        newPosts++;
      }
    });

    console.log(`Sync complete. Added ${newPosts} new posts.`);
  } catch (error) {
    console.error('Post sync failed:', error);
  }
});

// Create HTTP server with WebSocket upgrade support
const server = http.createServer((req, res) => {
  router.handle(req, res);
});

// Handle WebSocket upgrades
server.on('upgrade', (request, socket, head) => {
  wsServer.handleUpgrade(request, socket, head);
});

// WebSocket connection handling
wsServer.on('connection', (client) => {
  console.log('WebSocket client connected');

  client.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      // Broadcast to all clients
      wsServer.broadcast({
        user: data.user || 'Anonymous',
        text: security.sanitizeInput(data.text, 'html'),
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('WebSocket message error:', error);
    }
  });

  client.on('close', () => {
    console.log('WebSocket client disconnected');
  });
});

// Error handling
process.on('uncaughtException', (error) => {
  monitor.trackError(error, { type: 'uncaughtException' });
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  monitor.trackError(new Error(reason), {
    type: 'unhandledRejection',
    promise,
  });
  console.error('Unhandled Rejection:', reason);
});

const PORT = process.env.PORT || 4123;
const WS_PORT = process.env.WS_PORT || 8080;

// Enhanced server startup with port conflict resolution
function startServer(port, retries = 3) {
  server.listen(port, () => {
    console.log(
      `🚀 Min FullStack Framework running on http://localhost:${port}`,
    );
    console.log(`🌐 WebSocket server on ws://localhost:${WS_PORT}`);
    console.log(`📁 Static files: /assets`);
    console.log(`🔗 API endpoints: /api/*`);
    console.log(`📊 Admin: /admin`);
    console.log(`💬 Real-time chat: /chat`);
    console.log(`❤️  Health check: /health`);
    console.log(`📈 Metrics: /metrics`);
    console.log(`🎨 Tailwind test: /test-tailwind`);
    console.log(`⏰ Cron jobs scheduled: ${cron.list().length}`);
    console.log(`🔒 Security features enabled`);
    console.log(`📊 Performance monitoring active`);
    console.log(
      `\n✅ Server started successfully! Visit http://localhost:${port}`,
    );
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.log(`⚠️  Port ${port} is already in use.`);

      if (retries > 0) {
        const newPort = port + 1;
        console.log(`🔄 Trying port ${newPort}... (${retries} retries left)`);
        server.close();
        setTimeout(() => {
          startServer(newPort, retries - 1);
        }, 1000);
      } else {
        console.error(
          `❌ Could not find an available port after multiple attempts.`,
        );
        console.error(
          `💡 Try manually killing processes: pkill -f "node server.js"`,
        );
        console.error(`💡 Or check what's using the port: lsof -i :${PORT}`);
        process.exit(1);
      }
    } else {
      console.error('❌ Server error:', error);
      monitor.trackError(error, { type: 'server_error' });
      process.exit(1);
    }
  });
}

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('\n🛑 SIGTERM received. Gracefully shutting down...');
  server.close(() => {
    console.log('✅ Server closed gracefully');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n🛑 SIGINT received (Ctrl+C). Gracefully shutting down...');
  server.close(() => {
    console.log('✅ Server closed gracefully');
    process.exit(0);
  });
});

// Start the server with enhanced error handling
startServer(PORT);

// Development mode enhancements
if (process.env.DEV_MODE === 'true') {
  // Inject live reload script into HTML responses
  const originalEnd = router.constructor.prototype._handle404;

  // Override HTML responses to inject live reload
  const injectLiveReload = (html) => {
    if (html.includes('</body>')) {
      const liveReloadScript = `
        <script>
          // Development live reload
          console.log('🔧 Development mode active');
        </script>
      `;
      return html.replace('</body>', liveReloadScript + '</body>');
    }
    return html;
  };

  // Monkey patch response.end for HTML content
  const originalCreateServer = http.createServer;
  router._injectLiveReload = injectLiveReload;

  console.log('🔧 Development mode enhancements loaded');
}
