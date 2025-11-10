// Min FullStack Framework - Enhanced Modular Frontend
class MinApp {
  constructor() {
    this.apiBase = '/api';
    this.components = new Map();
    this.modules = new Map();
    this.state = new Map();
    this.eventBus = new EventTarget();
    this.init();
  }

  init() {
    this.initModules();
    this.initComponents();
    this.bindGlobalEvents();
    this.loadInitialData();
    this.setupPerformanceMonitoring();
    console.log(
      '🚀 Min FullStack Framework v2.0 initialized with Tailwind CSS',
    );
  }

  initModules() {
    // State Management Module
    this.modules.set('state', {
      get: (key) => this.state.get(key),
      set: (key, value) => {
        const oldValue = this.state.get(key);
        this.state.set(key, value);
        this.eventBus.dispatchEvent(
          new CustomEvent('stateChange', {
            detail: { key, value, oldValue },
          }),
        );
      },
      subscribe: (key, callback) => {
        this.eventBus.addEventListener('stateChange', (event) => {
          if (event.detail.key === key) {
            callback(event.detail.value, event.detail.oldValue);
          }
        });
      },
    });

    // API Module
    this.modules.set('api', {
      get: async (endpoint, options = {}) => {
        return this.makeRequest('GET', endpoint, null, options);
      },
      post: async (endpoint, data, options = {}) => {
        return this.makeRequest('POST', endpoint, data, options);
      },
      put: async (endpoint, data, options = {}) => {
        return this.makeRequest('PUT', endpoint, data, options);
      },
      delete: async (endpoint, options = {}) => {
        return this.makeRequest('DELETE', endpoint, null, options);
      },
    });

    // UI Module
    this.modules.set('ui', {
      showMessage: this.showMessage.bind(this),
      showModal: this.showModal.bind(this),
      hideModal: this.hideModal.bind(this),
      showLoading: this.showLoading.bind(this),
      hideLoading: this.hideLoading.bind(this),
      animate: this.animate.bind(this),
    });

    // Utils Module
    this.modules.set('utils', {
      formatDate: (date) => new Date(date).toLocaleDateString(),
      formatDateTime: (date) => new Date(date).toLocaleString(),
      escapeHtml: this.escapeHtml.bind(this),
      debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
          const later = () => {
            clearTimeout(timeout);
            func(...args);
          };
          clearTimeout(timeout);
          timeout = setTimeout(later, wait);
        };
      },
      throttle: (func, limit) => {
        let inThrottle;
        return function () {
          const args = arguments;
          const context = this;
          if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => (inThrottle = false), limit);
          }
        };
      },
    });

    console.log('📦 Modules initialized:', Array.from(this.modules.keys()));
  }

  async makeRequest(method, endpoint, data = null, options = {}) {
    const config = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      config.body = JSON.stringify(data);
    }

    try {
      if (!options.silent) {
        this.showLoading();
      }

      const response = await fetch(`${this.apiBase}${endpoint}`, config);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `HTTP ${response.status}`);
      }

      return result;
    } catch (error) {
      console.error(`API ${method} ${endpoint} error:`, error);
      if (!options.silent) {
        this.showMessage(error.message, 'error');
      }
      throw error;
    } finally {
      if (!options.silent) {
        this.hideLoading();
      }
    }
  }

  initComponents() {
    // Auto-initialize components with data attributes
    document.querySelectorAll('[data-component]').forEach((element) => {
      const componentName = element.dataset.component;
      this.initializeComponent(element, componentName);
    });

    console.log('🧩 Components initialized:', this.components.size);
  }

  initializeComponent(element, componentName) {
    try {
      // Get component props from data attributes
      const props = {};
      Object.keys(element.dataset).forEach((key) => {
        if (key.startsWith('prop')) {
          const propName = key.replace('prop', '').toLowerCase();
          try {
            props[propName] = JSON.parse(element.dataset[key]);
          } catch {
            props[propName] = element.dataset[key];
          }
        }
      });

      // Initialize component based on name
      let component;
      switch (componentName) {
        case 'navigation':
          if (typeof Navigation !== 'undefined') {
            component = new Navigation(element, props);
          }
          break;
        case 'post-card':
          if (typeof PostCard !== 'undefined') {
            component = new PostCard(element, props);
          }
          break;
        default:
          console.warn(`Unknown component: ${componentName}`);
          return;
      }

      if (component) {
        this.components.set(element, component);
      }
    } catch (error) {
      console.error(`Error initializing component ${componentName}:`, error);
    }
  }

  bindGlobalEvents() {
    // Handle form submissions globally
    document.addEventListener('submit', (e) => {
      if (e.target.classList.contains('api-form')) {
        e.preventDefault();
        this.handleFormSubmit(e.target);
      }
    });

    // Handle API action buttons
    document.addEventListener('click', (e) => {
      if (e.target.dataset.action) {
        this.handleAction(e.target.dataset.action, e.target);
      }
    });

    // Handle navigation
    document.addEventListener('click', (e) => {
      if (e.target.matches('a[href^="/"]') && !e.target.target) {
        // Only prevent default for internal links that don't open in new tab
        const href = e.target.getAttribute('href');
        if (href !== window.location.pathname) {
          // Allow normal navigation for now
          // In full SPA mode, you'd use: e.preventDefault(); this.navigate(href);
        }
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'r':
            if (e.shiftKey) {
              e.preventDefault();
              this.refreshData();
            }
            break;
        }
      }
    });
  }

  async loadInitialData() {
    try {
      // Load posts if on homepage
      if (
        window.location.pathname === '/' ||
        window.location.pathname === '/index.html'
      ) {
        await this.loadPosts(true);
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
    }
  }

  async loadPosts(silent = false) {
    try {
      const posts = await this.modules.get('api').get('/posts', { silent });

      if (posts) {
        this.modules.get('state').set('posts', posts);
        this.renderPosts(posts.slice(0, 12));
        if (!silent) {
          this.showMessage('Posts loaded successfully', 'success');
        }
      }
    } catch (error) {
      console.error('Error loading posts:', error);
      if (!silent) {
        this.showMessage('Failed to load posts', 'error');
      }
    }
  }

  renderPosts(posts) {
    const container = document.querySelector('#posts-container .grid');
    if (!container) return;

    // Animate out existing posts
    container.style.transition = 'opacity 0.3s ease';
    container.style.opacity = '0.5';

    setTimeout(() => {
      container.innerHTML = posts
        .map(
          (post, index) => `
        <div data-component="post-card" 
             data-prop-post='${JSON.stringify(post)}' 
             class="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-lg transition-all duration-300 animate-fadeInUp overflow-hidden"
             style="animation-delay: ${index * 50}ms">
        </div>
      `,
        )
        .join('');

      // Re-initialize post card components
      container
        .querySelectorAll('[data-component="post-card"]')
        .forEach((element) => {
          this.initializeComponent(element, 'post-card');
        });

      container.style.opacity = '1';
    }, 200);
  }

  async handleFormSubmit(form) {
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const endpoint = form.action.replace(
        window.location.origin + this.apiBase,
        '',
      );
      const method = form.method.toUpperCase();

      await this.modules.get('api')[method.toLowerCase()](endpoint, data);

      this.showMessage('Success!', 'success');
      form.reset();

      // Refresh data if needed
      if (endpoint.includes('posts')) {
        await this.loadPosts(true);
      }
    } catch (error) {
      console.error('Form submission error:', error);
    }
  }

  async handleAction(action, element) {
    const id = element.dataset.id;

    switch (action) {
      case 'view-post':
        await this.viewPost(id);
        break;
      case 'refresh-posts':
        await this.loadPosts();
        break;
      case 'sync-posts':
        await this.syncPosts();
        break;
      case 'toggle-theme':
        this.toggleTheme();
        break;
      case 'load-more':
        await this.loadMorePosts();
        break;
    }
  }

  async viewPost(id) {
    try {
      const post = await this.modules.get('api').get(`/posts/${id}`);
      this.showPostModal(post);
    } catch (error) {
      console.error('Error viewing post:', error);
    }
  }

  async syncPosts() {
    try {
      this.showMessage('Syncing posts from external API...', 'info');
      await this.loadPosts();
      this.showMessage('Posts synchronized successfully', 'success');
    } catch (error) {
      console.error('Sync error:', error);
      this.showMessage('Failed to sync posts', 'error');
    }
  }

  async loadMorePosts() {
    try {
      const currentPosts = this.modules.get('state').get('posts') || [];
      const allPosts = await this.modules
        .get('api')
        .get('/posts', { silent: true });

      const nextBatch = allPosts.slice(
        currentPosts.length,
        currentPosts.length + 6,
      );
      if (nextBatch.length > 0) {
        const newPosts = [...currentPosts, ...nextBatch];
        this.modules.get('state').set('posts', newPosts);
        this.renderPosts(newPosts);
        this.showMessage(`Loaded ${nextBatch.length} more posts`, 'success');
      } else {
        this.showMessage('No more posts to load', 'info');
      }
    } catch (error) {
      console.error('Error loading more posts:', error);
      this.showMessage('Failed to load more posts', 'error');
    }
  }

  navigate(url) {
    window.history.pushState({}, '', url);
    // In a full SPA, you'd handle route changes here
    window.location.href = url;
  }

  refreshData() {
    this.showMessage('Refreshing data...', 'info');
    this.loadPosts();
  }

  toggleTheme() {
    const html = document.documentElement;
    if (html.classList.contains('dark')) {
      html.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      this.showMessage('Light theme activated', 'info');
    } else {
      html.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      this.showMessage('Dark theme activated', 'info');
    }
  }

  setupPerformanceMonitoring() {
    // Monitor performance
    if (window.performance && window.performance.mark) {
      window.performance.mark('app-init-complete');

      // Log performance metrics after a delay
      setTimeout(() => {
        const marks = performance.getEntriesByType('mark');
        const measures = performance.getEntriesByType('measure');
        console.log('📊 Performance metrics:', { marks, measures });

        // Log page load time
        const loadTime =
          performance.timing.loadEventEnd - performance.timing.navigationStart;
        console.log(`📊 Page load time: ${loadTime}ms`);
      }, 1000);
    }

    // Monitor memory usage (if available)
    if (performance.memory) {
      setInterval(() => {
        const memory = performance.memory;
        console.log('📊 Memory usage:', {
          used: Math.round(memory.usedJSHeapSize / 1024 / 1024) + 'MB',
          total: Math.round(memory.totalJSHeapSize / 1024 / 1024) + 'MB',
          limit: Math.round(memory.jsHeapSizeLimit / 1024 / 1024) + 'MB',
        });
      }, 30000); // Every 30 seconds
    }
  }

  showPostModal(post) {
    const modal = this.getOrCreateModal();

    modal.querySelector('#modal-title').textContent =
      post.title || 'Untitled Post';
    modal.querySelector('#modal-content').innerHTML = `
      <div class="prose max-w-none">
        <div class="mb-6">
          <h4 class="text-lg font-semibold text-gray-900 mb-3">Content</h4>
          <div class="bg-gray-50 p-4 rounded-lg">
            <p class="text-gray-700">${this.escapeHtml(
              post.body || 'No content available',
            )}</p>
          </div>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          ${
            post._created
              ? `
            <div class="bg-blue-50 p-3 rounded-lg">
              <strong class="text-blue-800">Created:</strong>
              <p class="text-blue-600">${new Date(
                post._created,
              ).toLocaleString()}</p>
            </div>
          `
              : ''
          }
          
          ${
            post._updated
              ? `
            <div class="bg-green-50 p-3 rounded-lg">
              <strong class="text-green-800">Updated:</strong>
              <p class="text-green-600">${new Date(
                post._updated,
              ).toLocaleString()}</p>
            </div>
          `
              : ''
          }
          
          ${
            post.externalId
              ? `
            <div class="bg-purple-50 p-3 rounded-lg">
              <strong class="text-purple-800">External ID:</strong>
              <p class="text-purple-600">${post.externalId}</p>
            </div>
          `
              : ''
          }
          
          <div class="bg-gray-50 p-3 rounded-lg">
            <strong class="text-gray-800">Internal ID:</strong>
            <p class="text-gray-600 font-mono text-xs">${post._id}</p>
          </div>
        </div>
      </div>
    `;

    this.showModal(modal);
  }

  getOrCreateModal() {
    let modal = document.getElementById('app-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'app-modal';
      modal.className = 'fixed inset-0 z-50 hidden';
      modal.innerHTML = `
        <div class="modal-backdrop fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm transition-opacity"></div>
        <div class="modal-container fixed inset-0 flex items-center justify-center p-4">
          <div class="modal-content bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto transform transition-all">
            <div class="modal-header flex items-center justify-between p-6 border-b border-gray-200">
              <h3 id="modal-title" class="text-xl font-semibold text-gray-900"></h3>
              <button class="modal-close text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>
            <div class="modal-body p-6">
              <div id="modal-content"></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      // Bind close events
      modal
        .querySelector('.modal-close')
        .addEventListener('click', () => this.hideModal());
      modal
        .querySelector('.modal-backdrop')
        .addEventListener('click', () => this.hideModal());

      // Escape key to close
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
          this.hideModal();
        }
      });
    }

    return modal;
  }

  showModal(modal = null) {
    const modalElement = modal || document.getElementById('app-modal');
    if (modalElement) {
      modalElement.classList.remove('hidden');
      document.body.style.overflow = 'hidden';

      // Animate in
      requestAnimationFrame(() => {
        const backdrop = modalElement.querySelector('.modal-backdrop');
        const content = modalElement.querySelector('.modal-content');

        backdrop.style.opacity = '0';
        content.style.opacity = '0';
        content.style.transform = 'scale(0.95) translateY(-10px)';

        setTimeout(() => {
          backdrop.style.transition = 'opacity 0.3s ease';
          content.style.transition = 'all 0.3s ease';
          backdrop.style.opacity = '1';
          content.style.opacity = '1';
          content.style.transform = 'scale(1) translateY(0)';
        }, 10);
      });
    }
  }

  hideModal() {
    const modal = document.getElementById('app-modal');
    if (modal && !modal.classList.contains('hidden')) {
      const backdrop = modal.querySelector('.modal-backdrop');
      const content = modal.querySelector('.modal-content');

      backdrop.style.opacity = '0';
      content.style.opacity = '0';
      content.style.transform = 'scale(0.95) translateY(-10px)';

      setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
      }, 300);
    }
  }

  showLoading() {
    let loader = document.querySelector('.app-loader');
    if (!loader) {
      loader = document.createElement('div');
      loader.className = 'app-loader fixed top-4 right-4 z-50';
      loader.innerHTML = `
        <div class="bg-blue-600 text-white px-3 py-2 rounded-lg shadow-lg flex items-center space-x-2 transform transition-all">
          <div class="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
          <span class="text-sm font-medium">Loading...</span>
        </div>
      `;
      document.body.appendChild(loader);
    }

    loader.style.display = 'block';
    loader.style.transform = 'translateX(0)';
    loader.style.opacity = '1';
  }

  hideLoading() {
    const loader = document.querySelector('.app-loader');
    if (loader) {
      loader.style.transform = 'translateX(100%)';
      loader.style.opacity = '0';
      setTimeout(() => {
        loader.style.display = 'none';
      }, 300);
    }
  }

  showMessage(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className =
      'toast fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium max-w-sm transform transition-all';

    const colors = {
      success: 'bg-green-600',
      error: 'bg-red-600',
      warning: 'bg-yellow-600',
      info: 'bg-blue-600',
    };

    const icons = {
      success: '✓',
      error: '✕',
      warning: '⚠',
      info: 'ℹ',
    };

    toast.className += ` ${colors[type] || colors.info}`;
    toast.innerHTML = `
      <div class="flex items-center space-x-2">
        <span class="text-lg">${icons[type] || icons.info}</span>
        <span>${this.escapeHtml(message)}</span>
      </div>
    `;

    document.body.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
      toast.style.transform = 'translateX(100%)';

      setTimeout(() => {
        toast.style.transform = 'translateX(0)';
      }, 10);
    });

    // Auto remove
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
          if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
          }
        }, 300);
      }
    }, 5000);

    // Click to dismiss
    toast.addEventListener('click', () => {
      if (toast.parentNode) {
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
          if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
          }
        }, 300);
      }
    });
  }

  animate(element, animation, options = {}) {
    return new Promise((resolve) => {
      const animationName = `animate-${animation}`;
      element.classList.add(animationName);

      const cleanup = () => {
        element.classList.remove(animationName);
        resolve();
      };

      element.addEventListener('animationend', cleanup, { once: true });

      if (options.duration) {
        setTimeout(cleanup, options.duration);
      }
    });
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Module accessor
  module(name) {
    return this.modules.get(name);
  }

  // Component accessor
  component(element) {
    return this.components.get(element);
  }
}

// Initialize app when DOM is ready
let appInstance = null;

function initApp() {
  if (!appInstance) {
    appInstance = new MinApp();

    // Make globally accessible for debugging
    window.MinApp = appInstance;
    window.MinFramework = {
      app: appInstance,
      api: appInstance.module('api'),
      state: appInstance.module('state'),
      ui: appInstance.module('ui'),
      utils: appInstance.module('utils'),
    };

    console.log('🚀 MinFramework global object available for debugging');
  }
  return appInstance;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MinApp, initApp };
}
