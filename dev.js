#!/usr/bin/env node

// Advanced development server with live reload (Next.js style)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { WebSocketServer } = require('./core/websocket');

let serverProcess = null;
let liveReloadServer = null;
let connectedClients = new Set();

function startServer() {
  console.log('🚀 Starting Min FullStack Framework...');

  // Set development environment
  const env = { ...process.env, NODE_ENV: 'development', DEV_MODE: 'true' };

  serverProcess = spawn('node', ['server.js'], {
    stdio: 'inherit',
    cwd: process.cwd(),
    env,
  });

  serverProcess.on('close', (code) => {
    if (code !== null) {
      console.log(`\n📊 Server stopped with code ${code}`);
    }
  });
}

function startLiveReloadServer() {
  const PORT = process.env.LIVERELOAD_PORT || 35730; // Changed default port
  console.log(`🔄 Starting live reload server on port ${PORT}...`);

  liveReloadServer = http.createServer();
  const wsServer = new WebSocketServer();

  liveReloadServer.on('upgrade', (request, socket, head) => {
    wsServer.handleUpgrade(request, socket, head);
  });

  wsServer.on('connection', (client) => {
    console.log('🔗 Live reload client connected');
    connectedClients.add(client);

    client.on('close', () => {
      connectedClients.delete(client);
      console.log('🔌 Live reload client disconnected');
    });
  });

  liveReloadServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️  Port ${PORT} in use, trying ${PORT + 1}...`);
      process.env.LIVERELOAD_PORT = PORT + 1;
      setTimeout(() => startLiveReloadServer(), 1000);
    } else {
      console.error('🔴 Live reload server error:', err);
    }
  });

  liveReloadServer.listen(PORT, () => {
    console.log(`🔄 Live reload enabled on port ${PORT}`);
  });

  return wsServer;
}

function notifyClients(changeType, filename) {
  const message = {
    type: 'reload',
    changeType,
    filename,
    timestamp: Date.now(),
  };

  connectedClients.forEach((client) => {
    if (client.isAlive) {
      client.send(JSON.stringify(message));
    }
  });

  console.log(
    `🔄 Notified ${connectedClients.size} clients about ${changeType}: ${filename}`,
  );
}

function restartServer(filename) {
  console.log(`\n🔄 Restarting server due to: ${filename}`);

  if (serverProcess) {
    serverProcess.kill();
  }

  setTimeout(() => {
    startServer();
    // Notify clients after server restart
    setTimeout(() => {
      notifyClients('server-restart', filename);
    }, 2000);
  }, 1000);
}

function reloadClients(filename) {
  console.log(`\n🔄 Hot reloading clients due to: ${filename}`);
  notifyClients('hot-reload', filename);
}

function watchFiles() {
  const watchPaths = [
    { path: './server.js', action: 'restart' },
    { path: './core/', action: 'restart' },
    { path: './assets/', action: 'reload' },
    { path: './views/', action: 'reload' },
    { path: './components/', action: 'reload' },
    { path: './src/', action: 'reload' },
    { path: './src/', action: 'restart' },
    { path: './components/', action: 'reload' },
    { path: './modules/', action: 'reload' },
  ];

  watchPaths.forEach(({ path: watchPath, action }) => {
    if (fs.existsSync(watchPath)) {
      fs.watch(watchPath, { recursive: true }, (eventType, filename) => {
        if (
          filename &&
          (filename.endsWith('.js') ||
            filename.endsWith('.ts') ||
            filename.endsWith('.css') ||
            filename.endsWith('.html') ||
            filename.endsWith('.json'))
        ) {
          console.log(`📝 File changed: ${filename} (${action})`);

          if (action === 'restart') {
            restartServer(filename);
          } else if (action === 'reload') {
            reloadClients(filename);
          }
        }
      });
    }
  });

  console.log('👀 Watching for file changes...');
  console.log('🔄 Live reload enabled on port 35729');
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  if (serverProcess) {
    serverProcess.kill();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  if (serverProcess) {
    serverProcess.kill();
  }
  process.exit(0);
});

// Start development server
console.log('🔧 Min FullStack Framework - Development Mode');
// console.log('🌊 Next.js-style live reload enabled');
console.log('Press Ctrl+C to stop\n');

const wsServer = startLiveReloadServer();
startServer();
watchFiles();
