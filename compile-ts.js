#!/usr/bin/env node

// Simple TypeScript compilation script - zero dependencies
const TypeScriptCompiler = require('./core/typescript');
const path = require('path');

function main() {
  const args = process.argv.slice(2);
  const srcDir = args[0] || './src';
  const outDir = args[1] || './dist';

  console.log('🔷 Min FullStack TypeScript Compiler');
  console.log(`📁 Source: ${srcDir}`);
  console.log(`📁 Output: ${outDir}`);
  console.log('');

  const compiler = new TypeScriptCompiler({ outDir });

  if (args.includes('--watch') || args.includes('-w')) {
    console.log('👀 Watching for changes...');
    compiler.watch(srcDir, outDir);
  } else {
    const results = compiler.compileDirectory(srcDir, outDir);
    
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    
    console.log(`\n✅ Compilation complete:`);
    console.log(`   📄 ${successful} files compiled successfully`);
    if (failed > 0) {
      console.log(`   ❌ ${failed} files failed to compile`);
      process.exit(1);
    }
  }
}

if (require.main === module) {
  main();
}

module.exports = main;
