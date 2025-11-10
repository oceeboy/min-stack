// Cron job scheduler
class CronJob {
  constructor() {
    this.jobs = new Map();
    this.intervals = new Map();
  }

  // Add a scheduled job
  schedule(name, pattern, callback, options = {}) {
    const job = {
      name,
      pattern,
      callback,
      enabled: true,
      lastRun: null,
      nextRun: this._calculateNextRun(pattern),
      options
    };

    this.jobs.set(name, job);
    this._setupInterval(job);
    
    console.log(`Cron job '${name}' scheduled with pattern: ${pattern}`);
    return job;
  }

  // Remove a job
  remove(name) {
    if (this.intervals.has(name)) {
      clearInterval(this.intervals.get(name));
      this.intervals.delete(name);
    }
    this.jobs.delete(name);
    console.log(`Cron job '${name}' removed`);
  }

  // Enable/disable job
  toggle(name, enabled = null) {
    const job = this.jobs.get(name);
    if (!job) return false;

    job.enabled = enabled !== null ? enabled : !job.enabled;
    
    if (job.enabled) {
      this._setupInterval(job);
    } else if (this.intervals.has(name)) {
      clearInterval(this.intervals.get(name));
      this.intervals.delete(name);
    }
    
    return job.enabled;
  }

  // List all jobs
  list() {
    return Array.from(this.jobs.values()).map(job => ({
      name: job.name,
      pattern: job.pattern,
      enabled: job.enabled,
      lastRun: job.lastRun,
      nextRun: job.nextRun
    }));
  }

  // Setup interval for job
  _setupInterval(job) {
    if (this.intervals.has(job.name)) {
      clearInterval(this.intervals.get(job.name));
    }

    const interval = setInterval(() => {
      if (!job.enabled) return;

      const now = new Date();
      if (this._shouldRun(job.pattern, now)) {
        try {
          job.lastRun = now.toISOString();
          job.nextRun = this._calculateNextRun(job.pattern, now);
          job.callback();
          console.log(`Cron job '${job.name}' executed at ${job.lastRun}`);
        } catch (error) {
          console.error(`Error in cron job '${job.name}':`, error);
        }
      }
    }, 60000); // Check every minute

    this.intervals.set(job.name, interval);
  }

  // Simple cron pattern matching (supports basic patterns)
  _shouldRun(pattern, now) {
    // Support for simple patterns:
    // "*/5 * * * *" - every 5 minutes
    // "0 * * * *" - every hour
    // "0 0 * * *" - daily at midnight
    // "0 0 * * 0" - weekly on Sunday
    // "0 0 1 * *" - monthly on 1st

    const parts = pattern.split(' ');
    if (parts.length !== 5) return false;

    const [minute, hour, day, month, weekday] = parts;
    const nowMinute = now.getMinutes();
    const nowHour = now.getHours();
    const nowDay = now.getDate();
    const nowMonth = now.getMonth() + 1;
    const nowWeekday = now.getDay();

    return this._matchPattern(minute, nowMinute) &&
           this._matchPattern(hour, nowHour) &&
           this._matchPattern(day, nowDay) &&
           this._matchPattern(month, nowMonth) &&
           this._matchPattern(weekday, nowWeekday);
  }

  _matchPattern(pattern, value) {
    if (pattern === '*') return true;
    
    if (pattern.startsWith('*/')) {
      const interval = parseInt(pattern.substring(2));
      return value % interval === 0;
    }
    
    if (pattern.includes(',')) {
      return pattern.split(',').some(p => parseInt(p.trim()) === value);
    }
    
    return parseInt(pattern) === value;
  }

  _calculateNextRun(pattern, from = new Date()) {
    // Simple calculation - just add based on pattern
    const next = new Date(from);
    
    if (pattern.includes('*/')) {
      const parts = pattern.split(' ');
      if (parts[0].startsWith('*/')) {
        const minutes = parseInt(parts[0].substring(2));
        next.setMinutes(next.getMinutes() + minutes);
      } else if (parts[1].startsWith('*/')) {
        const hours = parseInt(parts[1].substring(2));
        next.setHours(next.getHours() + hours);
      }
    } else {
      // Default: next hour for simple patterns
      next.setHours(next.getHours() + 1);
      next.setMinutes(0);
      next.setSeconds(0);
    }
    
    return next.toISOString();
  }

  // Stop all jobs
  stopAll() {
    for (const name of this.intervals.keys()) {
      clearInterval(this.intervals.get(name));
    }
    this.intervals.clear();
    console.log('All cron jobs stopped');
  }
}

// Predefined common patterns
const CronPatterns = {
  EVERY_MINUTE: '* * * * *',
  EVERY_5_MINUTES: '*/5 * * * *',
  EVERY_10_MINUTES: '*/10 * * * *',
  EVERY_30_MINUTES: '*/30 * * * *',
  HOURLY: '0 * * * *',
  DAILY: '0 0 * * *',
  WEEKLY: '0 0 * * 0',
  MONTHLY: '0 0 1 * *'
};

module.exports = { CronJob, CronPatterns };
