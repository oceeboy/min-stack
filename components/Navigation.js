// Navigation Component
class Navigation extends Component {
  constructor(element, props) {
    super(element, props);
    this.state = {
      currentPath: window.location.pathname,
      mobileMenuOpen: false,
    };
  }

  bindEvents() {
    // Handle navigation clicks
    this.on('click', (e) => {
      if (e.target.matches('.nav-link')) {
        e.preventDefault();
        const href = e.target.getAttribute('href');
        this.navigate(href);
      } else if (e.target.matches('.mobile-menu-btn')) {
        this.toggleMobileMenu();
      }
    });

    // Handle browser back/forward
    window.addEventListener('popstate', () => {
      this.setState({ currentPath: window.location.pathname });
    });
  }

  template() {
    const { mobileMenuOpen, currentPath } = this.state;

    return `
      <nav class="bg-white shadow-lg border-b border-gray-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between h-16">
            <div class="flex items-center">
              <div class="flex-shrink-0 flex items-center">
                <h1 class="text-2xl font-bold text-blue-600">🚀 MinStack</h1>
              </div>
              
              <div class="hidden md:ml-6 md:flex md:space-x-8">
                ${this.renderNavLinks()}
              </div>
            </div>

            <div class="hidden md:flex md:items-center md:space-x-4">
              ${this.renderUserMenu()}
            </div>

            <div class="md:hidden flex items-center">
              <button class="mobile-menu-btn p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500">
                <svg class="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                  <path ${
                    mobileMenuOpen
                      ? 'd="M6 18L18 6M6 6l12 12"'
                      : 'd="M4 6h16M4 12h16M4 18h16"'
                  } stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        ${mobileMenuOpen ? this.renderMobileMenu() : ''}
      </nav>
    `;
  }

  renderNavLinks() {
    const links = [
      { href: '/', text: 'Home', icon: '🏠' },
      { href: '/admin', text: 'Admin', icon: '📊' },
      { href: '/chat', text: 'Chat', icon: '💬' },
      { href: '/health', text: 'Health', icon: '❤️' },
    ];

    return links
      .map((link) => {
        const isActive = this.state.currentPath === link.href;
        return `
        <a href="${
          link.href
        }" class="nav-link inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors duration-200 ${
          isActive
            ? 'border-blue-500 text-gray-900'
            : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
        }">
          <span class="mr-1">${link.icon}</span>
          ${link.text}
        </a>
      `;
      })
      .join('');
  }

  renderUserMenu() {
    return `
      <div class="flex items-center space-x-3">
        <div class="relative">
          <button class="flex text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            <div class="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-medium">
              U
            </div>
          </button>
        </div>
        
        <div class="flex items-center space-x-2 text-sm text-gray-600">
          <span class="hidden lg:block">Connected</span>
          <div class="h-2 w-2 bg-green-400 rounded-full animate-pulse"></div>
        </div>
      </div>
    `;
  }

  renderMobileMenu() {
    return `
      <div class="md:hidden">
        <div class="px-2 pt-2 pb-3 space-y-1 sm:px-3 bg-white border-t border-gray-200">
          ${this.renderMobileNavLinks()}
        </div>
      </div>
    `;
  }

  renderMobileNavLinks() {
    const links = [
      { href: '/', text: 'Home', icon: '🏠' },
      { href: '/admin', text: 'Admin', icon: '📊' },
      { href: '/chat', text: 'Chat', icon: '💬' },
      { href: '/health', text: 'Health', icon: '❤️' },
    ];

    return links
      .map((link) => {
        const isActive = this.state.currentPath === link.href;
        return `
        <a href="${
          link.href
        }" class="nav-link block px-3 py-2 rounded-md text-base font-medium transition-colors duration-200 ${
          isActive
            ? 'text-blue-600 bg-blue-50'
            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
        }">
          <span class="mr-2">${link.icon}</span>
          ${link.text}
        </a>
      `;
      })
      .join('');
  }

  navigate(href) {
    window.history.pushState(null, '', href);
    this.setState({ currentPath: href, mobileMenuOpen: false });

    // Emit navigation event
    this.element.dispatchEvent(
      new CustomEvent('navigate', {
        bubbles: true,
        detail: { href },
      }),
    );
  }

  toggleMobileMenu() {
    this.setState({ mobileMenuOpen: !this.state.mobileMenuOpen });
  }
}

// Register component
if (typeof window !== 'undefined' && window.ComponentSystem) {
  window.ComponentSystem.factory.register('navigation', Navigation);
}

module.exports = Navigation;
