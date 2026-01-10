/**
 * Navigation Module
 * Handles sticky navigation, mobile menu, smooth scrolling, and active section highlighting
 * 
 * @module navigation
 * @requires IntersectionObserver API
 */

(function initNavigation() {
  'use strict';

  // ============================================
  // Configuration and Constants
  // ============================================

  const CONFIG = Object.freeze({
    MOBILE_BREAKPOINT: 768,
    SCROLL_OFFSET: 80,
    INTERSECTION_THRESHOLD: 0.5,
    INTERSECTION_ROOT_MARGIN: '-80px 0px -50% 0px',
    DEBOUNCE_DELAY: 150,
    ANIMATION_DURATION: 300,
    FOCUS_TRAP_SELECTOR: 'a[href], button, [tabindex]:not([tabindex="-1"])',
  });

  const SELECTORS = Object.freeze({
    NAV: 'nav[role="navigation"]',
    NAV_LINKS: 'nav[role="navigation"] a[href^="#"]',
    SECTIONS: 'section[id]',
    MOBILE_TOGGLE: '.mobile-menu-toggle',
    NAV_LIST: 'nav[role="navigation"] ul',
    SKIP_LINK: '.skip-link',
  });

  const CLASSES = Object.freeze({
    ACTIVE: 'active',
    MENU_OPEN: 'menu-open',
    STICKY: 'sticky',
    HIDDEN: 'hidden',
  });

  const ARIA = Object.freeze({
    EXPANDED: 'aria-expanded',
    HIDDEN: 'aria-hidden',
    CURRENT: 'aria-current',
  });

  // ============================================
  // State Management
  // ============================================

  const state = {
    isMenuOpen: false,
    isMobile: false,
    activeSection: null,
    lastScrollY: 0,
    isScrolling: false,
    focusableElements: [],
    firstFocusableElement: null,
    lastFocusableElement: null,
  };

  // ============================================
  // DOM Element References
  // ============================================

  let elements = {
    nav: null,
    navLinks: [],
    sections: [],
    mobileToggle: null,
    navList: null,
  };

  // ============================================
  // Utility Functions
  // ============================================

  /**
   * Debounce function to limit execution rate
   * @param {Function} func - Function to debounce
   * @param {number} wait - Wait time in milliseconds
   * @returns {Function} Debounced function
   */
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * Throttle function to limit execution frequency
   * @param {Function} func - Function to throttle
   * @param {number} limit - Time limit in milliseconds
   * @returns {Function} Throttled function
   */
  function throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => {
          inThrottle = false;
        }, limit);
      }
    };
  }

  /**
   * Check if device is mobile based on viewport width
   * @returns {boolean} True if mobile viewport
   */
  function checkIsMobile() {
    return window.innerWidth < CONFIG.MOBILE_BREAKPOINT;
  }

  /**
   * Log structured message with context
   * @param {string} level - Log level (info, warn, error)
   * @param {string} message - Log message
   * @param {Object} context - Additional context data
   */
  function log(level, message, context = {}) {
    const logData = {
      timestamp: new Date().toISOString(),
      module: 'navigation',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Navigation]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Navigation]', message, logData);
    } else {
      console.log('[Navigation]', message, logData);
    }
  }

  // ============================================
  // Mobile Menu Management
  // ============================================

  /**
   * Create and inject mobile menu toggle button
   */
  function createMobileToggle() {
    if (!elements.nav) return;

    const toggle = document.createElement('button');
    toggle.className = 'mobile-menu-toggle';
    toggle.setAttribute('type', 'button');
    toggle.setAttribute(ARIA.EXPANDED, 'false');
    toggle.setAttribute(ARIA.HIDDEN, 'true');
    toggle.innerHTML = `
      <span class="hamburger-icon" aria-hidden="true">
        <span class="line"></span>
        <span class="line"></span>
        <span class="line"></span>
      </span>
      <span class="sr-only">Toggle navigation menu</span>
    `;

    const navContainer = elements.nav.querySelector('.nav-container');
    if (navContainer) {
      navContainer.insertBefore(toggle, elements.navList);
      elements.mobileToggle = toggle;
      log('info', 'Mobile toggle button created');
    }
  }

  /**
   * Update focusable elements list for focus trap
   */
  function updateFocusableElements() {
    if (!elements.navList) return;

    elements.focusableElements = Array.from(
      elements.navList.querySelectorAll(CONFIG.FOCUS_TRAP_SELECTOR)
    ).filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);

    elements.firstFocusableElement = elements.focusableElements[0];
    elements.lastFocusableElement = 
      elements.focusableElements[elements.focusableElements.length - 1];
  }

  /**
   * Handle focus trap within mobile menu
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleFocusTrap(event) {
    if (!state.isMenuOpen || !state.isMobile) return;
    if (event.key !== 'Tab') return;

    if (event.shiftKey) {
      if (document.activeElement === elements.firstFocusableElement) {
        event.preventDefault();
        elements.lastFocusableElement?.focus();
      }
    } else {
      if (document.activeElement === elements.lastFocusableElement) {
        event.preventDefault();
        elements.firstFocusableElement?.focus();
      }
    }
  }

  /**
   * Open mobile menu with animation
   */
  function openMenu() {
    if (state.isMenuOpen) return;

    state.isMenuOpen = true;
    document.body.classList.add(CLASSES.MENU_OPEN);
    
    if (elements.mobileToggle) {
      elements.mobileToggle.setAttribute(ARIA.EXPANDED, 'true');
    }

    if (elements.navList) {
      elements.navList.setAttribute(ARIA.HIDDEN, 'false');
      updateFocusableElements();
      
      // Focus first menu item after animation
      setTimeout(() => {
        elements.firstFocusableElement?.focus();
      }, CONFIG.ANIMATION_DURATION);
    }

    document.addEventListener('keydown', handleFocusTrap);
    log('info', 'Mobile menu opened');
  }

  /**
   * Close mobile menu with animation
   */
  function closeMenu() {
    if (!state.isMenuOpen) return;

    state.isMenuOpen = false;
    document.body.classList.remove(CLASSES.MENU_OPEN);
    
    if (elements.mobileToggle) {
      elements.mobileToggle.setAttribute(ARIA.EXPANDED, 'false');
      elements.mobileToggle.focus();
    }

    if (elements.navList) {
      elements.navList.setAttribute(ARIA.HIDDEN, 'true');
    }

    document.removeEventListener('keydown', handleFocusTrap);
    log('info', 'Mobile menu closed');
  }

  /**
   * Toggle mobile menu state
   */
  function toggleMenu() {
    if (state.isMenuOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  // ============================================
  // Smooth Scrolling
  // ============================================

  /**
   * Smooth scroll to target section
   * @param {string} targetId - Target section ID
   * @param {Event} event - Click event
   */
  function smoothScrollToSection(targetId, event) {
    event?.preventDefault();

    const targetSection = document.querySelector(targetId);
    if (!targetSection) {
      log('warn', 'Target section not found', { targetId });
      return;
    }

    const targetPosition = targetSection.offsetTop - CONFIG.SCROLL_OFFSET;
    
    window.scrollTo({
      top: targetPosition,
      behavior: 'smooth',
    });

    // Close mobile menu after navigation
    if (state.isMobile && state.isMenuOpen) {
      setTimeout(closeMenu, CONFIG.ANIMATION_DURATION);
    }

    // Update focus for accessibility
    targetSection.setAttribute('tabindex', '-1');
    targetSection.focus({ preventScroll: true });
    
    log('info', 'Smooth scroll initiated', { targetId, targetPosition });
  }

  /**
   * Handle navigation link clicks
   * @param {Event} event - Click event
   */
  function handleNavLinkClick(event) {
    const link = event.currentTarget;
    const href = link.getAttribute('href');

    if (!href || !href.startsWith('#')) return;

    smoothScrollToSection(href, event);
  }

  // ============================================
  // Active Section Highlighting
  // ============================================

  /**
   * Update active navigation link
   * @param {string} sectionId - Active section ID
   */
  function updateActiveLink(sectionId) {
    if (state.activeSection === sectionId) return;

    state.activeSection = sectionId;

    elements.navLinks.forEach(link => {
      const href = link.getAttribute('href');
      const isActive = href === `#${sectionId}`;

      if (isActive) {
        link.classList.add(CLASSES.ACTIVE);
        link.setAttribute(ARIA.CURRENT, 'page');
      } else {
        link.classList.remove(CLASSES.ACTIVE);
        link.removeAttribute(ARIA.CURRENT);
      }
    });

    log('info', 'Active section updated', { sectionId });
  }

  /**
   * Intersection Observer callback for section visibility
   * @param {IntersectionObserverEntry[]} entries - Observer entries
   */
  function handleIntersection(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting && entry.intersectionRatio >= CONFIG.INTERSECTION_THRESHOLD) {
        updateActiveLink(entry.target.id);
      }
    });
  }

  /**
   * Initialize Intersection Observer for sections
   */
  function initIntersectionObserver() {
    if (!('IntersectionObserver' in window)) {
      log('warn', 'IntersectionObserver not supported');
      return;
    }

    const observerOptions = {
      root: null,
      rootMargin: CONFIG.INTERSECTION_ROOT_MARGIN,
      threshold: CONFIG.INTERSECTION_THRESHOLD,
    };

    const observer = new IntersectionObserver(handleIntersection, observerOptions);

    elements.sections.forEach(section => {
      observer.observe(section);
    });

    log('info', 'Intersection Observer initialized', { 
      sectionsCount: elements.sections.length 
    });
  }

  // ============================================
  // Responsive Behavior
  // ============================================

  /**
   * Handle viewport resize
   */
  const handleResize = debounce(() => {
    const wasMobile = state.isMobile;
    state.isMobile = checkIsMobile();

    if (elements.mobileToggle) {
      elements.mobileToggle.setAttribute(
        ARIA.HIDDEN, 
        state.isMobile ? 'false' : 'true'
      );
    }

    // Close menu when switching to desktop
    if (wasMobile && !state.isMobile && state.isMenuOpen) {
      closeMenu();
    }

    // Reset nav list visibility for desktop
    if (!state.isMobile && elements.navList) {
      elements.navList.removeAttribute(ARIA.HIDDEN);
    }

    log('info', 'Viewport resized', { 
      isMobile: state.isMobile,
      width: window.innerWidth 
    });
  }, CONFIG.DEBOUNCE_DELAY);

  // ============================================
  // Keyboard Navigation
  // ============================================

  /**
   * Handle keyboard navigation
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleKeyboardNav(event) {
    // Close menu on Escape
    if (event.key === 'Escape' && state.isMenuOpen) {
      closeMenu();
      return;
    }

    // Handle arrow key navigation in menu
    if (!state.isMenuOpen || !state.isMobile) return;

    const currentIndex = elements.focusableElements.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        nextIndex = (currentIndex + 1) % elements.focusableElements.length;
        elements.focusableElements[nextIndex]?.focus();
        break;

      case 'ArrowUp':
        event.preventDefault();
        nextIndex = currentIndex === 0 
          ? elements.focusableElements.length - 1 
          : currentIndex - 1;
        elements.focusableElements[nextIndex]?.focus();
        break;

      case 'Home':
        event.preventDefault();
        elements.firstFocusableElement?.focus();
        break;

      case 'End':
        event.preventDefault();
        elements.lastFocusableElement?.focus();
        break;
    }
  }

  // ============================================
  // Event Listeners Setup
  // ============================================

  /**
   * Attach all event listeners
   */
  function attachEventListeners() {
    // Mobile toggle
    if (elements.mobileToggle) {
      elements.mobileToggle.addEventListener('click', toggleMenu);
    }

    // Navigation links
    elements.navLinks.forEach(link => {
      link.addEventListener('click', handleNavLinkClick);
    });

    // Window events
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyboardNav);

    // Close menu on outside click
    document.addEventListener('click', (event) => {
      if (!state.isMenuOpen || !state.isMobile) return;
      
      const isClickInside = elements.nav?.contains(event.target);
      if (!isClickInside) {
        closeMenu();
      }
    });

    log('info', 'Event listeners attached');
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Cache DOM element references
   */
  function cacheElements() {
    elements.nav = document.querySelector(SELECTORS.NAV);
    elements.navLinks = Array.from(document.querySelectorAll(SELECTORS.NAV_LINKS));
    elements.sections = Array.from(document.querySelectorAll(SELECTORS.SECTIONS));
    elements.navList = document.querySelector(SELECTORS.NAV_LIST);

    if (!elements.nav) {
      log('error', 'Navigation element not found');
      return false;
    }

    if (elements.navLinks.length === 0) {
      log('warn', 'No navigation links found');
    }

    if (elements.sections.length === 0) {
      log('warn', 'No sections found for highlighting');
    }

    return true;
  }

  /**
   * Initialize navigation functionality
   */
  function init() {
    try {
      log('info', 'Initializing navigation module');

      // Cache DOM elements
      if (!cacheElements()) {
        log('error', 'Failed to cache DOM elements');
        return;
      }

      // Check initial viewport state
      state.isMobile = checkIsMobile();

      // Create mobile toggle button
      createMobileToggle();

      // Attach event listeners
      attachEventListeners();

      // Initialize intersection observer for active section
      initIntersectionObserver();

      // Set initial mobile toggle visibility
      if (elements.mobileToggle) {
        elements.mobileToggle.setAttribute(
          ARIA.HIDDEN,
          state.isMobile ? 'false' : 'true'
        );
      }

      log('info', 'Navigation module initialized successfully', {
        isMobile: state.isMobile,
        linksCount: elements.navLinks.length,
        sectionsCount: elements.sections.length,
      });

    } catch (error) {
      log('error', 'Navigation initialization failed', {
        error: error.message,
        stack: error.stack,
      });
    }
  }

  // ============================================
  // Module Initialization
  // ============================================

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose public API for testing/debugging
  if (typeof window !== 'undefined') {
    window.navigationModule = {
      getState: () => ({ ...state }),
      closeMenu,
      openMenu,
    };
  }

})();