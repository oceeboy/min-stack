#!/usr/bin/env node

/**
 * Server Management Utility
 * Helps start, stop, and manage the Min FullStack Framework server
 */

const Security = require('./core/security');
const path = require('path');
const { exec } = require('child_process');

const DEFAULT_PORT = 4123;

class ServerManager {
  static async checkPort(port) {
    console.log(`🔍 Checking port ${port}...`);

    try {
      const isAvailable = await Security.checkPortAvailability(port);
      if (isAvailable) {
        console.log(`✅ Port ${port} is available`);
        return true;
      } else {
        console.log(`❌ Port ${port} is already in use`);
        return false;
      }
    } catch (error) {
      console.error(`❌ Error checking port ${port}:`, error.message);
      return false;
    }
  }

  static async findPort(startPort = DEFAULT_PORT) {
    console.log(`🔍 Finding available port starting from ${startPort}...`);

    try {
      const port = await Security.findAvailablePort(startPort);
      console.log(`✅ Found available port: ${port}`);
      return port;
    } catch (error) {
      console.error(`❌ Could not find available port:`, error.message);
      throw error;
    }
  }

  static async killPort(port) {
    console.log(`🔪 Attempting to kill processes on port ${port}...`);

    try {
      const killed = await Security.killProcessOnPort(port);
      if (killed) {
        console.log(`✅ Successfully killed processes on port ${port}`);
        // Wait a moment for the port to be fully released
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return true;
      } else {
        console.log(`ℹ️  No processes found on port ${port}`);
        return false;
      }
    } catch (error) {
      console.error(
        `❌ Error killing processes on port ${port}:`,
        error.message,
      );
      return false;
    }
  }

  static async startServer(port = DEFAULT_PORT, forceKill = false) {
    console.log(`🚀 Starting Min FullStack Framework server...`);

    // Check if port is available
    const isAvailable = await this.checkPort(port);

    if (!isAvailable) {
      if (forceKill) {
        console.log(
          `🔪 Force mode: killing existing processes on port ${port}`,
        );
        await this.killPort(port);
      } else {
        console.log(`⚠️  Port ${port} is in use. Finding alternative...`);
        port = await this.findPort(port);
      }
    }

    // Set environment variables
    process.env.PORT = port.toString();
    process.env.NODE_ENV = process.env.NODE_ENV || 'development';

    console.log(`🎯 Starting server on port ${port}...`);

    // Start the server
    require('./server.js');
  }

  static async status() {
    console.log(`📊 Server Status Check`);
    console.log(`═══════════════════════`);

    // Check default ports
    const ports = [4123, 4124, 4125, 8080];

    for (const port of ports) {
      const isAvailable = await Security.checkPortAvailability(port);
      console.log(
        `Port ${port}: ${isAvailable ? '🟢 Available' : '🔴 In Use'}`,
      );
    }

    // Process information
    const processInfo = Security.getProcessInfo();
    console.log(`\n🖥️  System Information:`);
    console.log(`   Process ID: ${processInfo.pid}`);
    console.log(`   Node.js Version: ${processInfo.version}`);
    console.log(`   Platform: ${processInfo.platform} (${processInfo.arch})`);
    console.log(
      `   Memory Usage: ${Math.round(
        processInfo.memory.heapUsed / 1024 / 1024,
      )}MB`,
    );
    console.log(`   Uptime: ${Math.round(processInfo.uptime)}s`);

    if (processInfo.loadAverage) {
      console.log(
        `   Load Average: ${processInfo.loadAverage
          .map((l) => l.toFixed(2))
          .join(', ')}`,
      );
    }
  }

  static showHelp() {
    console.log(`
🚀 Min FullStack Framework Server Manager

Usage: node server-manager.js [command] [options]

Commands:
  start [port]     Start the server (default port: 4123)
  start --force    Start server and kill existing processes if needed
  stop [port]      Stop server running on specified port
  restart [port]   Restart the server
  status           Check server and port status
  check [port]     Check if a specific port is available
  kill [port]      Kill processes on specified port
  find [port]      Find next available port starting from given port

Examples:
  node server-manager.js start        # Start on default port
  node server-manager.js start 3000   # Start on port 3000
  node server-manager.js start --force # Force start (kill existing)
  node server-manager.js stop 4123    # Stop server on port 4123
  node server-manager.js status       # Show status
  node server-manager.js kill 4123    # Kill processes on port 4123

Environment Variables:
  PORT=4123        # Default port
  NODE_ENV=development # Environment mode
    `);
  }
}

// Command line interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const port = parseInt(args[1]) || DEFAULT_PORT;
  const forceFlag = args.includes('--force') || args.includes('-f');

  try {
    switch (command) {
      case 'start':
        await ServerManager.startServer(port, forceFlag);
        break;

      case 'stop':
      case 'kill':
        await ServerManager.killPort(port);
        break;

      case 'restart':
        console.log(`🔄 Restarting server on port ${port}...`);
        await ServerManager.killPort(port);
        await new Promise((resolve) => setTimeout(resolve, 2000)); // Wait 2 seconds
        await ServerManager.startServer(port);
        break;

      case 'status':
        await ServerManager.status();
        break;

      case 'check':
        await ServerManager.checkPort(port);
        break;

      case 'find':
        await ServerManager.findPort(port);
        break;

      case 'help':
      case '--help':
      case '-h':
        ServerManager.showHelp();
        break;

      default:
        if (!command) {
          // No command provided, start server with enhanced error handling
          await ServerManager.startServer(DEFAULT_PORT, false);
        } else {
          console.error(`❌ Unknown command: ${command}`);
          console.log(
            `💡 Run 'node server-manager.js help' for usage information`,
          );
          process.exit(1);
        }
    }
  } catch (error) {
    console.error(`❌ Error:`, error.message);
    process.exit(1);
  }
}

// Only run if this file is executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });
}

module.exports = ServerManager;
