#!/usr/bin/env node

// Test script for Min FullStack Framework
const http = require('http');
const { performance } = require('perf_hooks');

const BASE_URL = 'http://localhost:4123';
const WS_URL = 'ws://localhost:8080';

console.log('🧪 Testing Min FullStack Framework...\n');

async function testEndpoint(path, method = 'GET', data = null) {
  const startTime = performance.now();

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 4123,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        const endTime = performance.now();
        const duration = (endTime - startTime).toFixed(2);

        resolve({
          status: res.statusCode,
          headers: res.headers,
          body,
          duration: `${duration}ms`,
        });
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function runTests() {
  const tests = [
    {
      name: '🏠 Homepage',
      path: '/',
      expectedStatus: 200,
    },
    {
      name: '📊 Health Check',
      path: '/health',
      expectedStatus: 200,
    },
    {
      name: '📈 Metrics',
      path: '/metrics',
      expectedStatus: 200,
    },
    {
      name: '📋 Admin Dashboard',
      path: '/admin',
      expectedStatus: 200,
    },
    {
      name: '💬 Chat Page',
      path: '/chat',
      expectedStatus: 200,
    },
    {
      name: '🗂️ API Posts',
      path: '/api/posts',
      expectedStatus: 200,
    },
    {
      name: '📄 Static CSS',
      path: '/assets/css/style.css',
      expectedStatus: 200,
    },
    {
      name: '📜 App JS',
      path: '/assets/js/app.js',
      expectedStatus: 200,
    },
    {
      name: '🧩 Base Component',
      path: '/components/base.js',
      expectedStatus: 200,
    },
    {
      name: '🧭 Navigation Component',
      path: '/components/Navigation.js',
      expectedStatus: 200,
    },
    {
      name: '📝 PostCard Component',
      path: '/components/PostCard.js',
      expectedStatus: 200,
    },
  ];

  console.log('Running endpoint tests...\n');

  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    try {
      const result = await testEndpoint(test.path);

      if (result.status === test.expectedStatus) {
        console.log(`✅ ${test.name} - ${result.status} (${result.duration})`);
        passed++;
      } else {
        console.log(
          `❌ ${test.name} - Expected ${test.expectedStatus}, got ${result.status}`,
        );
        failed++;
      }
    } catch (error) {
      console.log(`❌ ${test.name} - Error: ${error.message}`);
      failed++;
    }
  }

  console.log(`\n📊 Test Results:`);
  console.log(`   ✅ Passed: ${passed}`);
  console.log(`   ❌ Failed: ${failed}`);
  console.log(
    `   📈 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`,
  );

  // Test API functionality
  console.log('\n🔗 Testing API functionality...');

  try {
    // Test creating a post
    const createResult = await testEndpoint('/api/posts', 'POST', {
      title: 'Test Post',
      body: 'This is a test post created by the test script.',
    });

    if (createResult.status === 201) {
      console.log('✅ POST /api/posts - Create post successful');

      const postData = JSON.parse(createResult.body);

      // Test getting specific post
      const getResult = await testEndpoint(`/api/posts/${postData._id}`);

      if (getResult.status === 200) {
        console.log('✅ GET /api/posts/:id - Get specific post successful');
      } else {
        console.log('❌ GET /api/posts/:id failed');
      }
    } else {
      console.log('❌ POST /api/posts failed');
    }
  } catch (error) {
    console.log(`❌ API test error: ${error.message}`);
  }

  console.log('\n✨ Framework test completed!');
  console.log('\n📝 Manual testing recommendations:');
  console.log('   1. Open http://localhost:4123 in your browser');
  console.log('   2. Try the live chat at http://localhost:4123/chat');
  console.log('   3. Check the admin dashboard at http://localhost:4123/admin');
  console.log(
    '   4. Test live reload by editing any file in assets/ or components/',
  );
  console.log(
    '   5. Monitor real-time metrics at http://localhost:4123/metrics',
  );
}

// Check if server is running
testEndpoint('/health')
  .then(() => {
    console.log('🚀 Server detected, running tests...\n');
    runTests();
  })
  .catch(() => {
    console.log('❌ Server not running. Please start the server first:');
    console.log('   npm run dev');
    console.log('   # or');
    console.log('   npm start');
    process.exit(1);
  });
