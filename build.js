// Build script for production deployment
const fs = require('fs');
const path = require('path');
const TypeScriptCompiler = require('./core/typescript');

class BuildSystem {
  constructor() {
    this.typescript = new TypeScriptCompiler();
    this.buildDir = './build';
    this.distDir = './dist';
  }

  async build() {
    console.log('🔨 Starting build process...');
    
    try {
      // Create build directory
      this.ensureDirectory(this.buildDir);
      this.ensureDirectory(this.distDir);

      // Copy essential files
      await this.copyFiles();
      
      // Compile TypeScript if any exists
      await this.compileTypeScript();
      
      // Minify CSS and JS
      await this.minifyAssets();
      
      // Generate production config
      await this.generateConfig();
      
      console.log('✅ Build completed successfully!');
      console.log(`📦 Build output: ${this.buildDir}`);
      
    } catch (error) {
      console.error('❌ Build failed:', error);
      process.exit(1);
    }
  }

  ensureDirectory(dir) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async copyFiles() {
    const filesToCopy = [
      'server.js',
      'package.json',
      'core/',
      'assets/',
      'data/',
      'views/'
    ];

    for (const file of filesToCopy) {
      const srcPath = path.resolve(file);
      const destPath = path.resolve(this.buildDir, file);
      
      if (fs.existsSync(srcPath)) {
        this.copyRecursive(srcPath, destPath);
        console.log(`📁 Copied: ${file}`);
      }
    }
  }

  copyRecursive(src, dest) {
    const stat = fs.statSync(src);
    
    if (stat.isDirectory()) {
      this.ensureDirectory(dest);
      const items = fs.readdirSync(src);
      
      items.forEach(item => {
        this.copyRecursive(
          path.join(src, item),
          path.join(dest, item)
        );
      });
    } else {
      const destDir = path.dirname(dest);
      this.ensureDirectory(destDir);
      fs.copyFileSync(src, dest);
    }
  }

  async compileTypeScript() {
    if (fs.existsSync('./src')) {
      console.log('🔷 Compiling TypeScript...');
      const results = this.typescript.compileDirectory('./src', this.distDir);
      
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      
      console.log(`✅ TypeScript: ${successful} compiled, ${failed} failed`);
    }
  }

  async minifyAssets() {
    console.log('🗜️ Minifying assets...');
    
    // Simple CSS minification
    const cssFiles = this.findFiles(path.join(this.buildDir, 'assets/css'), '.css');
    cssFiles.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      const minified = this.minifyCSS(content);
      fs.writeFileSync(file, minified);
    });

    // Simple JS minification
    const jsFiles = this.findFiles(path.join(this.buildDir, 'assets/js'), '.js');
    jsFiles.forEach(file => {
      const content = fs.readFileSync(file, 'utf8');
      const minified = this.minifyJS(content);
      fs.writeFileSync(file, minified);
    });
  }

  minifyCSS(css) {
    return css
      .replace(/\/\*[\s\S]*?\*\//g, '') // Remove comments
      .replace(/\s+/g, ' ') // Collapse whitespace
      .replace(/;\s*}/g, '}') // Remove last semicolon
      .replace(/\s*{\s*/g, '{') // Clean braces
      .replace(/;\s*/g, ';') // Clean semicolons
      .replace(/,\s*/g, ',') // Clean commas
      .trim();
  }

  minifyJS(js) {
    return js
      .replace(/\/\*[\s\S]*?\*\//g, '') // Remove block comments
      .replace(/\/\/.*$/gm, '') // Remove line comments
      .replace(/\s+/g, ' ') // Collapse whitespace
      .replace(/;\s*}/g, '}') // Clean up
      .trim();
  }

  findFiles(dir, extension) {
    const files = [];
    
    if (!fs.existsSync(dir)) return files;
    
    const items = fs.readdirSync(dir);
    
    items.forEach(item => {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        files.push(...this.findFiles(fullPath, extension));
      } else if (item.endsWith(extension)) {
        files.push(fullPath);
      }
    });
    
    return files;
  }

  async generateConfig() {
    const config = {
      name: 'min-fullstack',
      version: '1.0.0',
      built: new Date().toISOString(),
      environment: 'production',
      port: process.env.PORT || 4123,
      features: {
        router: true,
        database: true,
        templates: true,
        cron: true,
        typescript: true,
        static: true
      }
    };

    fs.writeFileSync(
      path.join(this.buildDir, 'config.json'),
      JSON.stringify(config, null, 2)
    );

    console.log('⚙️ Generated production config');
  }
}

// Run build if called directly
if (require.main === module) {
  const builder = new BuildSystem();
  builder.build();
}

module.exports = BuildSystem;
