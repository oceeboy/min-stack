// Base Component System for Min FullStack Framework
class Component {
  constructor(element, props = {}) {
    this.element =
      typeof element === 'string' ? document.querySelector(element) : element;
    this.props = props;
    this.state = {};
    this.children = new Map();

    if (!this.element) {
      throw new Error('Component element not found');
    }

    this.init();
  }

  init() {
    this.bindEvents();
    this.render();
  }

  // Override in child components
  bindEvents() {}

  render() {
    if (this.template) {
      this.element.innerHTML = this.template();
    }
  }

  // State management
  setState(newState, callback) {
    const prevState = { ...this.state };
    this.state = { ...this.state, ...newState };

    // Re-render if state changed
    if (JSON.stringify(prevState) !== JSON.stringify(this.state)) {
      this.render();
      if (callback) callback();
    }
  }

  // Props update
  setProps(newProps) {
    this.props = { ...this.props, ...newProps };
    this.render();
  }

  // Event handling
  on(event, handler) {
    this.element.addEventListener(event, handler.bind(this));
    return this;
  }

  // Child component management
  addChild(name, component) {
    this.children.set(name, component);
    return this;
  }

  getChild(name) {
    return this.children.get(name);
  }

  // Utility methods
  $(selector) {
    return this.element.querySelector(selector);
  }

  $$(selector) {
    return this.element.querySelectorAll(selector);
  }

  addClass(className) {
    this.element.classList.add(className);
    return this;
  }

  removeClass(className) {
    this.element.classList.remove(className);
    return this;
  }

  toggleClass(className) {
    this.element.classList.toggle(className);
    return this;
  }

  show() {
    this.element.style.display = 'block';
    return this;
  }

  hide() {
    this.element.style.display = 'none';
    return this;
  }

  // Cleanup
  destroy() {
    this.children.forEach((child) => {
      if (child.destroy) child.destroy();
    });
    this.children.clear();

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}

// Component Factory
class ComponentFactory {
  constructor() {
    this.components = new Map();
  }

  register(name, componentClass) {
    this.components.set(name, componentClass);
    return this;
  }

  create(name, element, props) {
    const ComponentClass = this.components.get(name);
    if (!ComponentClass) {
      throw new Error(`Component '${name}' not found`);
    }
    return new ComponentClass(element, props);
  }

  // Auto-initialize components with data-component attribute
  autoInit(root = document) {
    const elements = root.querySelectorAll('[data-component]');
    const instances = [];

    elements.forEach((element) => {
      const componentName = element.getAttribute('data-component');
      const props = this.parseProps(element);

      try {
        const instance = this.create(componentName, element, props);
        instances.push(instance);
      } catch (error) {
        console.error(
          `Failed to initialize component '${componentName}':`,
          error,
        );
      }
    });

    return instances;
  }

  parseProps(element) {
    const props = {};

    // Parse data attributes as props
    Array.from(element.attributes).forEach((attr) => {
      if (attr.name.startsWith('data-prop-')) {
        const propName = attr.name
          .replace('data-prop-', '')
          .replace(/-./g, (x) => x[1].toUpperCase());
        try {
          props[propName] = JSON.parse(attr.value);
        } catch {
          props[propName] = attr.value;
        }
      }
    });

    return props;
  }
}

// Export global component system
window.ComponentSystem = {
  Component,
  factory: new ComponentFactory(),
};

module.exports = { Component, ComponentFactory };
