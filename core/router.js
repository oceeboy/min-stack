// Core Router - Handle different URL paths
const url = require('url');
const path = require('path');

class Router {
  constructor() {
    this.routes = new Map();
    this.middleware = [];
    this.staticPaths = new Map();
  }

  // Add middleware
  use(middleware) {
    this.middleware.push(middleware);
    return this;
  }

  // Add static file serving
  static(route, directory) {
    this.staticPaths.set(route, directory);
    return this;
  }

  // HTTP Methods
  get(path, handler) {
    this._addRoute('GET', path, handler);
    return this;
  }

  post(path, handler) {
    this._addRoute('POST', path, handler);
    return this;
  }

  put(path, handler) {
    this._addRoute('PUT', path, handler);
    return this;
  }

  delete(path, handler) {
    this._addRoute('DELETE', path, handler);
    return this;
  }

  _addRoute(method, routePath, handler) {
    const key = `${method}:${routePath}`;
    this.routes.set(key, {
      method,
      path: routePath,
      handler,
      params: this._extractParams(routePath)
    });
  }

  _extractParams(routePath) {
    const params = [];
    const regex = routePath.replace(/:([^/]+)/g, (match, param) => {
      params.push(param);
      return '([^/]+)';
    });
    return { params, regex: new RegExp(`^${regex}$`) };
  }

  // Handle incoming request
  handle(req, res) {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    // Add request context
    req.query = parsedUrl.query;
    req.params = {};

    // Run middleware
    this._runMiddleware(req, res, () => {
      // Check for static files first
      if (this._handleStatic(req, res, pathname)) {
        return;
      }

      // Find matching route
      const route = this._findRoute(method, pathname);
      if (route) {
        req.params = route.params;
        route.handler(req, res);
      } else {
        this._handle404(res);
      }
    });
  }

  _runMiddleware(req, res, next) {
    let index = 0;
    const runNext = () => {
      if (index >= this.middleware.length) {
        next();
        return;
      }
      const middleware = this.middleware[index++];
      middleware(req, res, runNext);
    };
    runNext();
  }

  _findRoute(method, pathname) {
    // Try exact match first
    const exactKey = `${method}:${pathname}`;
    if (this.routes.has(exactKey)) {
      const route = this.routes.get(exactKey);
      return { ...route, params: {} };
    }

    // Try parameterized routes
    for (const [key, route] of this.routes) {
      if (route.method === method && route.params.regex) {
        const match = pathname.match(route.params.regex);
        if (match) {
          const params = {};
          route.params.params.forEach((param, index) => {
            params[param] = match[index + 1];
          });
          return { ...route, params };
        }
      }
    }
    return null;
  }

  _handleStatic(req, res, pathname) {
    const fs = require('fs');
    const mimeTypes = require('./mime-types');

    for (const [route, directory] of this.staticPaths) {
      if (pathname.startsWith(route)) {
        const filePath = path.join(directory, pathname.replace(route, ''));
        
        try {
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = path.extname(filePath).toLowerCase();
            const mimeType = mimeTypes.getMimeType(ext);
            
            res.writeHead(200, { 'Content-Type': mimeType });
            fs.createReadStream(filePath).pipe(res);
            return true;
          }
        } catch (error) {
          console.error('Static file error:', error);
        }
      }
    }
    return false;
  }

  _handle404(res) {
    res.writeHead(404, { 'Content-Type': 'text/html' });
    res.end(`
      <!DOCTYPE html>
      <html>
        <head><title>404 Not Found</title></head>
        <body>
          <h1>404 - Page Not Found</h1>
          <p>The requested resource could not be found.</p>
        </body>
      </html>
    `);
  }
}

module.exports = Router;
