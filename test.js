#!/usr/bin/env node

// Simple test runner for Min FullStack Framework
const http = require('http');
const fs = require('fs');
const path = require('path');

class TestRunner {
  constructor() {
    this.tests = [];
    this.passed = 0;
    this.failed = 0;
  }

  test(name, fn) {
    this.tests.push({ name, fn });
  }

  async run() {
    console.log('🧪 Min FullStack Framework Tests');
    console.log('='.repeat(40));

    for (const test of this.tests) {
      try {
        console.log(`\n🔍 Running: ${test.name}`);
        await test.fn();
        console.log(`✅ PASS: ${test.name}`);
        this.passed++;
      } catch (error) {
        console.log(`❌ FAIL: ${test.name}`);
        console.log(`   Error: ${error.message}`);
        this.failed++;
      }
    }

    console.log('\n' + '='.repeat(40));
    console.log(`📊 Results: ${this.passed} passed, ${this.failed} failed`);
    
    if (this.failed > 0) {
      process.exit(1);
    }
  }

  assert(condition, message = 'Assertion failed') {
    if (!condition) {
      throw new Error(message);
    }
  }

  assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(message || `Expected ${expected}, got ${actual}`);
    }
  }

  async assertRequest(url, expectedStatus = 200) {
    return new Promise((resolve, reject) => {
      const req = http.get(url, (res) => {
        if (res.statusCode === expectedStatus) {
          resolve(res);
        } else {
          reject(new Error(`Expected status ${expectedStatus}, got ${res.statusCode}`));
        }
      });

      req.on('error', reject);
      req.setTimeout(5000, () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
    });
  }
}

// Create test instance
const test = new TestRunner();

// Core Module Tests
test.test('Router module loads', () => {
  const Router = require('./core/router');
  test.assert(typeof Router === 'function', 'Router should be a constructor');
  
  const router = new Router();
  test.assert(typeof router.get === 'function', 'Router should have get method');
  test.assert(typeof router.post === 'function', 'Router should have post method');
});

test.test('Database module loads', () => {
  const Database = require('./core/database');
  test.assert(typeof Database === 'function', 'Database should be a constructor');
  
  const db = new Database({ dataDir: './test-data' });
  const collection = db.collection('test');
  test.assert(typeof collection.insert === 'function', 'Collection should have insert method');
  
  // Cleanup
  if (fs.existsSync('./test-data')) {
    fs.rmSync('./test-data', { recursive: true, force: true });
  }
});

test.test('Template Engine module loads', () => {
  const TemplateEngine = require('./core/template-engine');
  test.assert(typeof TemplateEngine === 'function', 'TemplateEngine should be a constructor');
});

test.test('TypeScript Compiler module loads', () => {
  const TypeScriptCompiler = require('./core/typescript');
  test.assert(typeof TypeScriptCompiler === 'function', 'TypeScriptCompiler should be a constructor');
  
  const compiler = new TypeScriptCompiler();
  test.assert(typeof compiler.compileContent === 'function', 'Compiler should have compileContent method');
});

test.test('Cron module loads', () => {
  const { CronJob, CronPatterns } = require('./core/cron');
  test.assert(typeof CronJob === 'function', 'CronJob should be a constructor');
  test.assert(typeof CronPatterns === 'object', 'CronPatterns should be an object');
});

test.test('MIME types module loads', () => {
  const mimeTypes = require('./core/mime-types');
  test.assert(typeof mimeTypes.getMimeType === 'function', 'Should have getMimeType function');
  
  const jsType = mimeTypes.getMimeType('.js');
  test.assertEqual(jsType, 'application/javascript', 'Should return correct MIME type for .js');
});

// File Structure Tests
test.test('Essential files exist', () => {
  const requiredFiles = [
    './server.js',
    './package.json',
    './core/router.js',
    './core/database.js',
    './core/template-engine.js',
    './core/cron.js',
    './core/typescript.js',
    './core/mime-types.js',
    './assets/css/style.css',
    './assets/js/app.js'
  ];

  requiredFiles.forEach(file => {
    test.assert(fs.existsSync(file), `File should exist: ${file}`);
  });
});

// Server Tests (if server is running)
test.test('Server responds to requests', async () => {
  try {
    await test.assertRequest('http://localhost:4123/', 200);
  } catch (error) {
    if (error.message.includes('ECONNREFUSED')) {
      console.log('   ℹ️  Server not running - skipping HTTP tests');
      return;
    }
    throw error;
  }
});

// TypeScript Compilation Test
test.test('TypeScript compilation works', () => {
  const TypeScriptCompiler = require('./core/typescript');
  const compiler = new TypeScriptCompiler();
  
  const tsCode = `
    interface TestInterface {
      name: string;
      value: number;
    }
    
    const test: TestInterface = {
      name: "test",
      value: 42
    };
  `;
  
  const result = compiler.compileContent(tsCode);
  test.assert(result.code.length > 0, 'Should produce compiled output');
  test.assert(!result.code.includes('interface'), 'Should remove TypeScript interfaces');
});

// Run all tests
if (require.main === module) {
  test.run().catch(console.error);
}

module.exports = TestRunner;
