// Performance monitoring and analytics
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

class Monitor extends EventEmitter {
  constructor(options = {}) {
    super();
    this.metrics = {
      requests: { total: 0, errors: 0, responses: {} },
      performance: { avgResponseTime: 0, responseTimeHistory: [] },
      memory: { usage: [], maxUsage: 0 },
      uptime: process.uptime(),
      errors: []
    };
    
    this.logFile = options.logFile || './logs/monitor.log';
    this.retentionDays = options.retentionDays || 7;
    this.collectInterval = options.collectInterval || 60000; // 1 minute
    
    this.ensureLogDir();
    this.startCollection();
  }

  ensureLogDir() {
    const logDir = path.dirname(this.logFile);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  }

  // Middleware for tracking requests
  trackRequest(req, res, next) {
    const startTime = process.hrtime();
    const startMemory = process.memoryUsage();

    // Track request
    this.metrics.requests.total++;

    res.on('finish', () => {
      const duration = process.hrtime(startTime);
      const responseTime = duration[0] * 1000 + duration[1] / 1e6; // Convert to ms

      // Update metrics
      this.updateResponseTime(responseTime);
      this.updateResponseStatus(res.statusCode);

      // Log request
      this.logRequest({
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        responseTime,
        timestamp: new Date().toISOString(),
        userAgent: req.headers['user-agent'] || 'Unknown',
        ip: req.connection.remoteAddress || 'Unknown'
      });

      // Emit event for real-time monitoring
      this.emit('request', {
        responseTime,
        statusCode: res.statusCode,
        method: req.method,
        url: req.url
      });
    });

    next();
  }

  updateResponseTime(time) {
    const history = this.metrics.performance.responseTimeHistory;
    history.push(time);
    
    // Keep only last 1000 requests
    if (history.length > 1000) {
      history.shift();
    }
    
    // Calculate average
    this.metrics.performance.avgResponseTime = 
      history.reduce((sum, t) => sum + t, 0) / history.length;
  }

  updateResponseStatus(statusCode) {
    const responses = this.metrics.requests.responses;
    responses[statusCode] = (responses[statusCode] || 0) + 1;
    
    if (statusCode >= 400) {
      this.metrics.requests.errors++;
    }
  }

  // Log request to file
  logRequest(requestData) {
    const logEntry = JSON.stringify(requestData) + '\n';
    
    fs.appendFile(this.logFile, logEntry, (error) => {
      if (error) {
        console.error('Failed to write log:', error);
      }
    });
  }

  // Error tracking
  trackError(error, context = {}) {
    const errorData = {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      context
    };

    this.metrics.errors.push(errorData);
    
    // Keep only last 100 errors
    if (this.metrics.errors.length > 100) {
      this.metrics.errors.shift();
    }

    this.logRequest({ type: 'error', ...errorData });
    this.emit('error', errorData);
  }

  // Start automatic data collection
  startCollection() {
    setInterval(() => {
      this.collectSystemMetrics();
    }, this.collectInterval);

    // Initial collection
    this.collectSystemMetrics();
  }

  collectSystemMetrics() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    const memoryData = {
      rss: memUsage.rss,
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      external: memUsage.external,
      timestamp: new Date().toISOString()
    };

    this.metrics.memory.usage.push(memoryData);
    
    // Update max usage
    if (memUsage.rss > this.metrics.memory.maxUsage) {
      this.metrics.memory.maxUsage = memUsage.rss;
    }

    // Keep only last 1440 entries (24 hours at 1-minute intervals)
    if (this.metrics.memory.usage.length > 1440) {
      this.metrics.memory.usage.shift();
    }

    // Update uptime
    this.metrics.uptime = process.uptime();

    // Emit metrics update
    this.emit('metrics', {
      memory: memoryData,
      uptime: this.metrics.uptime
    });
  }

  // Get current metrics
  getMetrics() {
    return {
      ...this.metrics,
      timestamp: new Date().toISOString()
    };
  }

  // Get health status
  getHealthStatus() {
    const metrics = this.getMetrics();
    const memoryUsageMB = metrics.memory.usage.slice(-1)[0]?.rss / 1024 / 1024 || 0;
    const errorRate = metrics.requests.total > 0 ? 
      (metrics.requests.errors / metrics.requests.total) * 100 : 0;

    return {
      status: this.determineHealthStatus(memoryUsageMB, errorRate, metrics.performance.avgResponseTime),
      memory: {
        current: Math.round(memoryUsageMB),
        max: Math.round(metrics.memory.maxUsage / 1024 / 1024)
      },
      performance: {
        avgResponseTime: Math.round(metrics.performance.avgResponseTime),
        errorRate: Math.round(errorRate * 100) / 100
      },
      uptime: Math.round(metrics.uptime),
      requests: metrics.requests.total,
      errors: metrics.requests.errors
    };
  }

  determineHealthStatus(memoryMB, errorRate, avgResponseTime) {
    if (memoryMB > 500 || errorRate > 5 || avgResponseTime > 2000) {
      return 'critical';
    } else if (memoryMB > 200 || errorRate > 1 || avgResponseTime > 1000) {
      return 'warning';
    }
    return 'healthy';
  }

  // Generate report
  generateReport(days = 1) {
    const report = {
      period: `Last ${days} day(s)`,
      summary: this.getHealthStatus(),
      details: this.getMetrics(),
      recommendations: this.generateRecommendations()
    };

    return report;
  }

  generateRecommendations() {
    const health = this.getHealthStatus();
    const recommendations = [];

    if (health.memory.current > 200) {
      recommendations.push('Consider optimizing memory usage or increasing available RAM');
    }

    if (health.performance.errorRate > 1) {
      recommendations.push('High error rate detected. Review error logs and fix issues');
    }

    if (health.performance.avgResponseTime > 1000) {
      recommendations.push('Response times are high. Consider optimizing database queries or caching');
    }

    if (recommendations.length === 0) {
      recommendations.push('System is running optimally');
    }

    return recommendations;
  }

  // Clean old logs
  cleanOldLogs() {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

    // This is a simple implementation - in production you'd want more sophisticated log rotation
    console.log(`Cleaning logs older than ${cutoffDate.toISOString()}`);
  }
}

module.exports = Monitor;
