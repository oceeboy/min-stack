// TypeScript transpiler (simple)
const fs = require('fs');
const path = require('path');

class TypeScriptCompiler {
  constructor(options = {}) {
    this.outDir = options.outDir || './dist';
    this.sourceMap = options.sourceMap || false;
    this.target = options.target || 'es5';
    this.cache = new Map();
  }

  // Compile TypeScript file to JavaScript
  compile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    return this.compileContent(content, filePath);
  }

  // Compile TypeScript content
  compileContent(content, filePath = 'inline.ts') {
    // Simple TypeScript to JavaScript transformation
    // This is a basic implementation - for production, use official TypeScript compiler
    
    let js = content;

    // Remove type annotations
    js = this._removeTypeAnnotations(js);
    
    // Convert interface declarations
    js = this._convertInterfaces(js);
    
    // Convert class property declarations
    js = this._convertClassProperties(js);
    
    // Convert arrow functions with types
    js = this._convertArrowFunctions(js);
    
    // Convert import/export statements
    js = this._convertModules(js);

    return {
      code: js,
      map: this.sourceMap ? this._generateSourceMap(content, js, filePath) : null
    };
  }

  _removeTypeAnnotations(code) {
    // Remove function parameter types
    code = code.replace(/(\w+)\s*:\s*[^,)=]+/g, '$1');
    
    // Remove function return types
    code = code.replace(/\)\s*:\s*[^{;]+/g, ')');
    
    // Remove variable type annotations
    code = code.replace(/:\s*[^=;,){}[\]]+(?=[=;,){}[\]])/g, '');
    
    // Remove generic types
    code = code.replace(/<[^>]+>/g, '');
    
    // Remove type assertions
    code = code.replace(/\s+as\s+\w+/g, '');
    
    return code;
  }

  _convertInterfaces(code) {
    // Convert interfaces to comments (they don't exist at runtime)
    return code.replace(/interface\s+\w+\s*\{[^}]*\}/gs, '// Interface removed during compilation');
  }

  _convertClassProperties(code) {
    // Convert class property declarations to constructor assignments
    return code.replace(
      /class\s+(\w+)[^{]*{([^}]*)}/gs,
      (match, className, body) => {
        const properties = [];
        const methods = [];
        
        // Extract properties and methods
        const lines = body.split('\n');
        let inConstructor = false;
        
        lines.forEach(line => {
          const trimmed = line.trim();
          if (trimmed.includes('constructor')) {
            inConstructor = true;
          } else if (trimmed === '}') {
            inConstructor = false;
          } else if (!inConstructor && trimmed.match(/^\w+[\s:]/)) {
            if (trimmed.includes('(')) {
              methods.push(line);
            } else {
              const propMatch = trimmed.match(/^(\w+)/);
              if (propMatch) {
                properties.push(propMatch[1]);
              }
            }
          } else {
            methods.push(line);
          }
        });

        return `class ${className} {${methods.join('\n')}}`;
      }
    );
  }

  _convertArrowFunctions(code) {
    // Convert arrow functions with type annotations
    return code.replace(/\(\s*([^)]+)\s*\)\s*=>/g, '($1) =>');
  }

  _convertModules(code) {
    // Convert ES6 imports to CommonJS
    code = code.replace(/import\s+(.+?)\s+from\s+['"](.+?)['"]/g, 'const $1 = require(\'$2\')');
    code = code.replace(/import\s+\*\s+as\s+(\w+)\s+from\s+['"](.+?)['"]/g, 'const $1 = require(\'$2\')');
    code = code.replace(/import\s+{([^}]+)}\s+from\s+['"](.+?)['"]/g, 'const {$1} = require(\'$2\')');
    
    // Convert ES6 exports to CommonJS
    code = code.replace(/export\s+default\s+/g, 'module.exports = ');
    code = code.replace(/export\s+{([^}]+)}/g, 'module.exports = {$1}');
    code = code.replace(/export\s+const\s+(\w+)/g, 'const $1')
          .replace(/export\s+function\s+(\w+)/g, 'function $1');
    
    return code;
  }

  _generateSourceMap(original, compiled, filePath) {
    // Simple source map generation
    return {
      version: 3,
      file: path.basename(filePath, '.ts') + '.js',
      sourceRoot: '',
      sources: [filePath],
      names: [],
      mappings: '',
      sourcesContent: [original]
    };
  }

  // Compile all TypeScript files in directory
  compileDirectory(srcDir, outDir = this.outDir) {
    const files = this._getTypeScriptFiles(srcDir);
    const results = [];

    files.forEach(filePath => {
      try {
        const result = this.compile(filePath);
        const relativePath = path.relative(srcDir, filePath);
        const outPath = path.join(outDir, relativePath.replace('.ts', '.js'));
        
        // Ensure output directory exists
        const outDirPath = path.dirname(outPath);
        if (!fs.existsSync(outDirPath)) {
          fs.mkdirSync(outDirPath, { recursive: true });
        }

        // Write compiled JavaScript
        fs.writeFileSync(outPath, result.code);
        
        // Write source map if enabled
        if (result.map) {
          fs.writeFileSync(outPath + '.map', JSON.stringify(result.map, null, 2));
        }

        results.push({
          input: filePath,
          output: outPath,
          success: true
        });

        console.log(`Compiled: ${filePath} -> ${outPath}`);
      } catch (error) {
        results.push({
          input: filePath,
          output: null,
          success: false,
          error: error.message
        });
        console.error(`Error compiling ${filePath}:`, error.message);
      }
    });

    return results;
  }

  _getTypeScriptFiles(dir) {
    const files = [];
    const items = fs.readdirSync(dir);

    items.forEach(item => {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        files.push(...this._getTypeScriptFiles(fullPath));
      } else if (item.endsWith('.ts')) {
        files.push(fullPath);
      }
    });

    return files;
  }

  // Watch for changes and auto-compile
  watch(srcDir, outDir = this.outDir) {
    console.log(`Watching TypeScript files in ${srcDir}...`);
    
    fs.watch(srcDir, { recursive: true }, (eventType, filename) => {
      if (filename && filename.endsWith('.ts')) {
        const filePath = path.join(srcDir, filename);
        if (fs.existsSync(filePath)) {
          console.log(`File changed: ${filename}`);
          try {
            const result = this.compile(filePath);
            const outPath = path.join(outDir, filename.replace('.ts', '.js'));
            fs.writeFileSync(outPath, result.code);
            console.log(`Recompiled: ${filename}`);
          } catch (error) {
            console.error(`Error recompiling ${filename}:`, error.message);
          }
        }
      }
    });
  }
}

module.exports = TypeScriptCompiler;
module.exports.compileDirectory = (srcDir, outDir) => {
  const compiler = new TypeScriptCompiler({ outDir });
  return compiler.compileDirectory(srcDir, outDir);
};
