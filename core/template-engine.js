// Custom Template Engine
const fs = require('fs');
const path = require('path');

class TemplateEngine {
  constructor(options = {}) {
    this.viewsDir = options.viewsDir || './views';
    this.extension = options.extension || '.html';
    this.cache = new Map();
    this.enableCache = options.cache !== false;
  }

  // Render template with data
  render(templateName, data = {}, callback) {
    const templatePath = path.join(this.viewsDir, templateName + this.extension);
    
    // Check cache first
    if (this.enableCache && this.cache.has(templatePath)) {
      const compiled = this.cache.get(templatePath);
      const result = this._execute(compiled, data);
      if (callback) callback(null, result);
      return result;
    }

    // Read template file
    fs.readFile(templatePath, 'utf8', (err, template) => {
      if (err) {
        if (callback) callback(err);
        return;
      }

      try {
        const compiled = this._compile(template);
        if (this.enableCache) {
          this.cache.set(templatePath, compiled);
        }
        const result = this._execute(compiled, data);
        if (callback) callback(null, result);
        return result;
      } catch (error) {
        if (callback) callback(error);
      }
    });
  }

  // Synchronous render
  renderSync(templateName, data = {}) {
    const templatePath = path.join(this.viewsDir, templateName + this.extension);
    
    if (this.enableCache && this.cache.has(templatePath)) {
      const compiled = this.cache.get(templatePath);
      return this._execute(compiled, data);
    }

    const template = fs.readFileSync(templatePath, 'utf8');
    const compiled = this._compile(template);
    if (this.enableCache) {
      this.cache.set(templatePath, compiled);
    }
    return this._execute(compiled, data);
  }

  // Compile template to executable function
  _compile(template) {
    // Support for includes
    template = this._processIncludes(template);
    
    // Convert template syntax to JavaScript
    let code = 'let __output = "";\n';
    
    // Split template into parts
    const parts = template.split(/\{\{|\}\}/);
    
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) {
        // HTML content
        code += `__output += ${JSON.stringify(parts[i])};\n`;
      } else {
        // JavaScript expression
        const expr = parts[i].trim();
        if (expr.startsWith('#if ')) {
          code += `if (${expr.substring(4)}) {\n`;
        } else if (expr === '/if') {
          code += '}\n';
        } else if (expr.startsWith('#each ')) {
          const match = expr.match(/#each (\w+) as (\w+)/);
          if (match) {
            code += `for (let ${match[2]} of ${match[1]} || []) {\n`;
          }
        } else if (expr === '/each') {
          code += '}\n';
        } else if (expr.startsWith('!')) {
          // Raw HTML (unescaped)
          code += `__output += (${expr.substring(1)}) || '';\n`;
        } else {
          // Escaped output
          code += `__output += this._escape((${expr}) || '');\n`;
        }
      }
    }
    
    code += 'return __output;';
    return new Function('data', code);
  }

  _processIncludes(template) {
    return template.replace(/\{\{\s*>\s*(\w+)\s*\}\}/g, (match, includeName) => {
      try {
        const includePath = path.join(this.viewsDir, includeName + this.extension);
        return fs.readFileSync(includePath, 'utf8');
      } catch (error) {
        console.warn(`Include not found: ${includeName}`);
        return '';
      }
    });
  }

  _execute(compiled, data) {
    // Make data properties available as variables
    const context = { ...data, _escape: this._escape };
    return compiled.call(context, data);
  }

  _escape(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Clear cache
  clearCache() {
    this.cache.clear();
  }
}

module.exports = TemplateEngine;
