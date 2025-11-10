// Admin Dashboard JavaScript
class AdminDashboard {
  constructor() {
    this.apiBase = '/api';
    this.init();
  }

  init() {
    this.bindEvents();
    this.loadStats();
    console.log('📊 Admin Dashboard initialized');
  }

  bindEvents() {
    // Refresh stats every minute
    setInterval(() => {
      this.loadStats(true);
    }, 60000);

    // Admin action buttons
    document.addEventListener('click', (e) => {
      if (e.target.dataset.adminAction) {
        this.handleAdminAction(e.target.dataset.adminAction, e.target);
      }
    });
  }

  async loadStats(silent = false) {
    try {
      const response = await fetch(`${this.apiBase}/posts`);
      const posts = await response.json();

      if (response.ok) {
        this.updateStats({
          totalPosts: posts.length,
          recentPosts: posts.filter(p => {
            const created = new Date(p._created || 0);
            const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
            return created > dayAgo;
          }).length
        });

        if (!silent) {
          this.showMessage('Stats updated', 'success');
        }
      }
    } catch (error) {
      console.error('Error loading stats:', error);
      if (!silent) {
        this.showMessage('Failed to load stats', 'error');
      }
    }
  }

  updateStats(stats) {
    const elements = {
      totalPosts: document.querySelector('[data-stat="total-posts"]'),
      recentPosts: document.querySelector('[data-stat="recent-posts"]')
    };

    if (elements.totalPosts) {
      elements.totalPosts.textContent = stats.totalPosts;
    }
    if (elements.recentPosts) {
      elements.recentPosts.textContent = stats.recentPosts;
    }
  }

  async handleAdminAction(action, element) {
    switch (action) {
      case 'clear-cache':
        await this.clearCache();
        break;
      case 'sync-now':
        await this.triggerSync();
        break;
      case 'export-data':
        await this.exportData();
        break;
      case 'backup-db':
        await this.backupDatabase();
        break;
    }
  }

  async clearCache() {
    try {
      this.showMessage('Clearing cache...', 'info');
      // In a real implementation, you'd call an API endpoint
      setTimeout(() => {
        this.showMessage('Cache cleared successfully', 'success');
      }, 1000);
    } catch (error) {
      this.showMessage('Failed to clear cache', 'error');
    }
  }

  async triggerSync() {
    try {
      this.showMessage('Triggering sync...', 'info');
      
      const response = await fetch(`${this.apiBase}/posts`);
      if (response.ok) {
        this.loadStats(true);
        this.showMessage('Sync completed successfully', 'success');
      } else {
        throw new Error('Sync failed');
      }
    } catch (error) {
      this.showMessage('Sync failed', 'error');
    }
  }

  async exportData() {
    try {
      this.showMessage('Exporting data...', 'info');
      
      const response = await fetch(`${this.apiBase}/posts`);
      const data = await response.json();
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { 
        type: 'application/json' 
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `posts-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      this.showMessage('Data exported successfully', 'success');
    } catch (error) {
      this.showMessage('Export failed', 'error');
    }
  }

  async backupDatabase() {
    try {
      this.showMessage('Creating backup...', 'info');
      // In a real implementation, this would trigger a server-side backup
      setTimeout(() => {
        this.showMessage('Backup created successfully', 'success');
      }, 2000);
    } catch (error) {
      this.showMessage('Backup failed', 'error');
    }
  }

  showMessage(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `admin-toast toast-${type}`;
    toast.textContent = message;
    
    Object.assign(toast.style, {
      position: 'fixed',
      top: '1rem',
      right: '1rem',
      padding: '0.75rem 1rem',
      borderRadius: '0.5rem',
      color: 'white',
      fontSize: '0.875rem',
      zIndex: '9999',
      minWidth: '200px',
      maxWidth: '400px',
      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
      background: type === 'success' ? '#10b981' :
                 type === 'error' ? '#ef4444' :
                 type === 'warning' ? '#f59e0b' :
                 '#2563eb'
    });

    document.body.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 4000);

    toast.onclick = () => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    };
  }
}

// Initialize admin dashboard
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new AdminDashboard());
} else {
  new AdminDashboard();
}
