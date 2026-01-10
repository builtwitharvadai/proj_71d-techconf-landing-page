/**
 * Performance Optimization Module
 * Implements lazy loading, image optimization, and performance monitoring
 * Provides comprehensive performance improvements for production deployment
 * 
 * @module performance
 */

(function initPerformance() {
  'use strict';

  // ============================================
  // Configuration and Constants
  // ============================================

  const CONFIG = Object.freeze({
    LAZY_LOAD_ROOT_MARGIN: '50px',
    LAZY_LOAD_THRESHOLD: 0.01,
    IMAGE_QUALITY: 80,
    IMAGE_FORMAT: 'auto',
    SMOOTH_SCROLL_DURATION: 800,
    PERFORMANCE_MARK_PREFIX: 'techconf',
    INTERSECTION_OBSERVER_SUPPORTED: 'IntersectionObserver' in window,
    PERFORMANCE_OBSERVER_SUPPORTED: 'PerformanceObserver' in window,
    RESOURCE_TIMING_BUFFER_SIZE: 250,
    METRICS_REPORT_INTERVAL_MS: 30000,
  });

  const SELECTORS = Object.freeze({
    LAZY_IMAGE: '[data-lazy-src]',
    LAZY_BACKGROUND: '[data-lazy-bg]',
    SMOOTH_SCROLL_LINK: 'a[href^="#"]',
    PERFORMANCE_CONTAINER: '[data-performance-metrics]',
  });

  const CLASSES = Object.freeze({
    IMAGE_LOADING: 'image-loading',
    IMAGE_LOADED: 'image-loaded',
    IMAGE_ERROR: 'image-error',
    LAZY_LOADED: 'lazy-loaded',
    SMOOTH_SCROLLING: 'smooth-scrolling',
  });

  const UNSPLASH_PARAMS = Object.freeze({
    DEFAULT_WIDTH: 800,
    DEFAULT_HEIGHT: 600,
    QUALITY: CONFIG.IMAGE_QUALITY,
    FORMAT: CONFIG.IMAGE_FORMAT,
    FIT: 'crop',
  });

  // ============================================
  // State Management
  // ============================================

  const state = {
    lazyLoadObserver: null,
    lazyImages: new Set(),
    loadedImages: new Set(),
    failedImages: new Set(),
    performanceMetrics: {
      imagesLoaded: 0,
      imagesFailed: 0,
      totalLoadTime: 0,
      averageLoadTime: 0,
      largestContentfulPaint: 0,
      firstContentfulPaint: 0,
      timeToInteractive: 0,
    },
    performanceMarks: new Map(),
    isMonitoring: false,
    resourceTimings: [],
  };

  // ============================================
  // Utility Functions
  // ============================================

  /**
   * Log structured message with context
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {Object} context - Additional context
   */
  function log(level, message, context = {}) {
    const logData = {
      timestamp: new Date().toISOString(),
      module: 'performance',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Performance]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Performance]', message, logData);
    } else {
      console.log('[Performance]', message, logData);
    }
  }

  /**
   * Create performance mark
   * @param {string} name - Mark name
   */
  function createPerformanceMark(name) {
    if (!performance.mark) return;

    const markName = `${CONFIG.PERFORMANCE_MARK_PREFIX}:${name}`;
    try {
      performance.mark(markName);
      state.performanceMarks.set(name, performance.now());
      log('info', 'Performance mark created', { mark: markName });
    } catch (error) {
      log('error', 'Failed to create performance mark', {
        mark: markName,
        error: error.message,
      });
    }
  }

  /**
   * Measure performance between marks
   * @param {string} name - Measure name
   * @param {string} startMark - Start mark name
   * @param {string} endMark - End mark name
   * @returns {number|null} Duration in milliseconds
   */
  function measurePerformance(name, startMark, endMark) {
    if (!performance.measure) return null;

    const measureName = `${CONFIG.PERFORMANCE_MARK_PREFIX}:${name}`;
    const startMarkName = `${CONFIG.PERFORMANCE_MARK_PREFIX}:${startMark}`;
    const endMarkName = `${CONFIG.PERFORMANCE_MARK_PREFIX}:${endMark}`;

    try {
      performance.measure(measureName, startMarkName, endMarkName);
      const measure = performance.getEntriesByName(measureName)[0];
      
      log('info', 'Performance measured', {
        measure: measureName,
        duration: measure.duration,
      });

      return measure.duration;
    } catch (error) {
      log('error', 'Failed to measure performance', {
        measure: measureName,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Sanitize URL
   * @param {string} url - URL to sanitize
   * @returns {string} Sanitized URL
   */
  function sanitizeURL(url) {
    if (!url) return '';
    
    try {
      const urlObj = new URL(url, window.location.origin);
      return urlObj.href;
    } catch (error) {
      log('warn', 'Invalid URL provided', { url, error: error.message });
      return '';
    }
  }

  // ============================================
  // Image Optimization
  // ============================================

  /**
   * Optimize Unsplash image URL with parameters
   * @param {string} url - Original Unsplash URL
   * @param {Object} options - Optimization options
   * @returns {string} Optimized URL
   */
  function optimizeUnsplashURL(url, options = {}) {
    if (!url || !url.includes('unsplash.com')) {
      return url;
    }

    try {
      const urlObj = new URL(url);
      const params = new URLSearchParams(urlObj.search);

      // Set optimization parameters
      const width = options.width || UNSPLASH_PARAMS.DEFAULT_WIDTH;
      const height = options.height || UNSPLASH_PARAMS.DEFAULT_HEIGHT;
      const quality = options.quality || UNSPLASH_PARAMS.QUALITY;
      const format = options.format || UNSPLASH_PARAMS.FORMAT;
      const fit = options.fit || UNSPLASH_PARAMS.FIT;

      params.set('w', width);
      params.set('h', height);
      params.set('q', quality);
      params.set('fm', format);
      params.set('fit', fit);

      // Add DPR for retina displays
      if (window.devicePixelRatio > 1) {
        params.set('dpr', Math.min(window.devicePixelRatio, 2));
      }

      urlObj.search = params.toString();
      
      log('info', 'Unsplash URL optimized', {
        original: url,
        optimized: urlObj.href,
        params: { width, height, quality, format, fit },
      });

      return urlObj.href;
    } catch (error) {
      log('error', 'Failed to optimize Unsplash URL', {
        url,
        error: error.message,
      });
      return url;
    }
  }

  /**
   * Get optimal image dimensions based on container
   * @param {HTMLElement} element - Image element
   * @returns {Object} Optimal dimensions
   */
  function getOptimalImageDimensions(element) {
    const rect = element.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    const width = Math.ceil(rect.width * dpr);
    const height = Math.ceil(rect.height * dpr);

    return {
      width: Math.min(width, 2400),
      height: Math.min(height, 1800),
    };
  }

  // ============================================
  // Lazy Loading Implementation
  // ============================================

  /**
   * Load image with error handling and metrics
   * @param {HTMLElement} element - Image element
   * @param {string} src - Image source URL
   * @returns {Promise<void>}
   */
  function loadImage(element, src) {
    return new Promise((resolve, reject) => {
      const startTime = performance.now();
      const img = new Image();

      img.onload = () => {
        const loadTime = performance.now() - startTime;
        
        if (element.tagName === 'IMG') {
          element.src = src;
        } else {
          element.style.backgroundImage = `url('${src}')`;
        }

        element.classList.remove(CLASSES.IMAGE_LOADING);
        element.classList.add(CLASSES.IMAGE_LOADED, CLASSES.LAZY_LOADED);
        element.removeAttribute('data-lazy-src');
        element.removeAttribute('data-lazy-bg');

        state.loadedImages.add(element);
        state.performanceMetrics.imagesLoaded++;
        state.performanceMetrics.totalLoadTime += loadTime;
        state.performanceMetrics.averageLoadTime = 
          state.performanceMetrics.totalLoadTime / state.performanceMetrics.imagesLoaded;

        log('info', 'Image loaded successfully', {
          src,
          loadTime: loadTime.toFixed(2),
          element: element.tagName,
        });

        resolve();
      };

      img.onerror = (error) => {
        element.classList.remove(CLASSES.IMAGE_LOADING);
        element.classList.add(CLASSES.IMAGE_ERROR);
        
        state.failedImages.add(element);
        state.performanceMetrics.imagesFailed++;

        log('error', 'Image failed to load', {
          src,
          error: error.message || 'Unknown error',
          element: element.tagName,
        });

        reject(new Error(`Failed to load image: ${src}`));
      };

      img.src = src;
    });
  }

  /**
   * Handle intersection observer callback
   * @param {IntersectionObserverEntry[]} entries - Observer entries
   * @param {IntersectionObserver} observer - Observer instance
   */
  async function handleIntersection(entries, observer) {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      const element = entry.target;
      
      // Stop observing this element
      observer.unobserve(element);
      state.lazyImages.delete(element);

      // Get image source
      const lazySrc = element.getAttribute('data-lazy-src');
      const lazyBg = element.getAttribute('data-lazy-bg');
      const src = lazySrc || lazyBg;

      if (!src) {
        log('warn', 'No lazy source found for element', { element });
        continue;
      }

      // Optimize URL if it's from Unsplash
      const dimensions = getOptimalImageDimensions(element);
      const optimizedSrc = optimizeUnsplashURL(src, dimensions);
      const sanitizedSrc = sanitizeURL(optimizedSrc);

      if (!sanitizedSrc) {
        log('error', 'Invalid image source', { src });
        continue;
      }

      // Add loading class
      element.classList.add(CLASSES.IMAGE_LOADING);

      // Load image
      try {
        await loadImage(element, sanitizedSrc);
      } catch (error) {
        log('error', 'Failed to load lazy image', {
          src: sanitizedSrc,
          error: error.message,
        });
      }
    }
  }

  /**
   * Initialize lazy loading for images
   */
  function initLazyLoading() {
    if (!CONFIG.INTERSECTION_OBSERVER_SUPPORTED) {
      log('warn', 'IntersectionObserver not supported, loading all images immediately');
      loadAllImagesImmediately();
      return;
    }

    try {
      // Create intersection observer
      state.lazyLoadObserver = new IntersectionObserver(handleIntersection, {
        root: null,
        rootMargin: CONFIG.LAZY_LOAD_ROOT_MARGIN,
        threshold: CONFIG.LAZY_LOAD_THRESHOLD,
      });

      // Find all lazy load images
      const lazyImages = document.querySelectorAll(SELECTORS.LAZY_IMAGE);
      const lazyBackgrounds = document.querySelectorAll(SELECTORS.LAZY_BACKGROUND);

      // Observe all lazy load elements
      [...lazyImages, ...lazyBackgrounds].forEach(element => {
        state.lazyImages.add(element);
        state.lazyLoadObserver.observe(element);
      });

      log('info', 'Lazy loading initialized', {
        imageCount: lazyImages.length,
        backgroundCount: lazyBackgrounds.length,
        total: state.lazyImages.size,
      });

    } catch (error) {
      log('error', 'Failed to initialize lazy loading', {
        error: error.message,
        stack: error.stack,
      });
      loadAllImagesImmediately();
    }
  }

  /**
   * Load all images immediately (fallback)
   */
  async function loadAllImagesImmediately() {
    const lazyImages = document.querySelectorAll(SELECTORS.LAZY_IMAGE);
    const lazyBackgrounds = document.querySelectorAll(SELECTORS.LAZY_BACKGROUND);

    const allElements = [...lazyImages, ...lazyBackgrounds];

    log('info', 'Loading all images immediately', {
      count: allElements.length,
    });

    for (const element of allElements) {
      const lazySrc = element.getAttribute('data-lazy-src');
      const lazyBg = element.getAttribute('data-lazy-bg');
      const src = lazySrc || lazyBg;

      if (!src) continue;

      const sanitizedSrc = sanitizeURL(src);
      if (!sanitizedSrc) continue;

      try {
        await loadImage(element, sanitizedSrc);
      } catch (error) {
        log('error', 'Failed to load image', {
          src: sanitizedSrc,
          error: error.message,
        });
      }
    }
  }

  // ============================================
  // Smooth Scrolling
  // ============================================

  /**
   * Smooth scroll to target element
   * @param {HTMLElement} target - Target element
   * @param {number} duration - Scroll duration
   */
  function smoothScrollTo(target, duration = CONFIG.SMOOTH_SCROLL_DURATION) {
    if (!target) return;

    const startPosition = window.pageYOffset;
    const targetPosition = target.getBoundingClientRect().top + startPosition;
    const distance = targetPosition - startPosition;
    const startTime = performance.now();

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
    }

    function animation(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = easeInOutCubic(progress);

      window.scrollTo(0, startPosition + distance * ease);

      if (progress < 1) {
        requestAnimationFrame(animation);
      } else {
        document.body.classList.remove(CLASSES.SMOOTH_SCROLLING);
        target.focus({ preventScroll: true });
        
        log('info', 'Smooth scroll completed', {
          target: target.id,
          duration: elapsed.toFixed(2),
        });
      }
    }

    document.body.classList.add(CLASSES.SMOOTH_SCROLLING);
    requestAnimationFrame(animation);
  }

  /**
   * Handle smooth scroll link click
   * @param {Event} event - Click event
   */
  function handleSmoothScrollClick(event) {
    const link = event.currentTarget;
    const href = link.getAttribute('href');

    if (!href || !href.startsWith('#')) return;

    const targetId = href.substring(1);
    if (!targetId) return;

    const target = document.getElementById(targetId);
    if (!target) {
      log('warn', 'Smooth scroll target not found', { targetId });
      return;
    }

    event.preventDefault();
    
    log('info', 'Smooth scroll initiated', {
      targetId,
      from: window.pageYOffset,
    });

    smoothScrollTo(target);

    // Update URL without triggering navigation
    if (history.pushState) {
      history.pushState(null, '', href);
    }
  }

  /**
   * Initialize smooth scrolling
   */
  function initSmoothScrolling() {
    const smoothScrollLinks = document.querySelectorAll(SELECTORS.SMOOTH_SCROLL_LINK);

    smoothScrollLinks.forEach(link => {
      link.addEventListener('click', handleSmoothScrollClick);
    });

    log('info', 'Smooth scrolling initialized', {
      linkCount: smoothScrollLinks.length,
    });
  }

  // ============================================
  // Performance Monitoring
  // ============================================

  /**
   * Collect Core Web Vitals
   */
  function collectCoreWebVitals() {
    if (!CONFIG.PERFORMANCE_OBSERVER_SUPPORTED) {
      log('warn', 'PerformanceObserver not supported');
      return;
    }

    try {
      // Largest Contentful Paint
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        state.performanceMetrics.largestContentfulPaint = lastEntry.renderTime || lastEntry.loadTime;
        
        log('info', 'LCP measured', {
          lcp: state.performanceMetrics.largestContentfulPaint.toFixed(2),
        });
      });
      lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });

      // First Contentful Paint
      const fcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          if (entry.name === 'first-contentful-paint') {
            state.performanceMetrics.firstContentfulPaint = entry.startTime;
            
            log('info', 'FCP measured', {
              fcp: state.performanceMetrics.firstContentfulPaint.toFixed(2),
            });
          }
        });
      });
      fcpObserver.observe({ entryTypes: ['paint'] });

      log('info', 'Core Web Vitals monitoring started');

    } catch (error) {
      log('error', 'Failed to collect Core Web Vitals', {
        error: error.message,
      });
    }
  }

  /**
   * Collect resource timing data
   */
  function collectResourceTimings() {
    if (!performance.getEntriesByType) return;

    try {
      const resources = performance.getEntriesByType('resource');
      
      state.resourceTimings = resources.map(resource => ({
        name: resource.name,
        type: resource.initiatorType,
        duration: resource.duration,
        size: resource.transferSize,
        startTime: resource.startTime,
      }));

      log('info', 'Resource timings collected', {
        count: state.resourceTimings.length,
      });

    } catch (error) {
      log('error', 'Failed to collect resource timings', {
        error: error.message,
      });
    }
  }

  /**
   * Get performance metrics summary
   * @returns {Object} Performance metrics
   */
  function getPerformanceMetrics() {
    return {
      ...state.performanceMetrics,
      lazyLoadStats: {
        total: state.lazyImages.size + state.loadedImages.size + state.failedImages.size,
        loaded: state.loadedImages.size,
        failed: state.failedImages.size,
        pending: state.lazyImages.size,
      },
      resourceTimings: state.resourceTimings,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Log performance metrics
   */
  function logPerformanceMetrics() {
    const metrics = getPerformanceMetrics();
    
    log('info', 'Performance metrics report', metrics);

    // Display metrics if container exists
    const container = document.querySelector(SELECTORS.PERFORMANCE_CONTAINER);
    if (container && process.env.NODE_ENV !== 'production') {
      container.textContent = JSON.stringify(metrics, null, 2);
    }
  }

  /**
   * Initialize performance monitoring
   */
  function initPerformanceMonitoring() {
    if (state.isMonitoring) return;

    state.isMonitoring = true;

    // Collect Core Web Vitals
    collectCoreWebVitals();

    // Collect resource timings on load
    if (document.readyState === 'complete') {
      collectResourceTimings();
    } else {
      window.addEventListener('load', collectResourceTimings);
    }

    // Set up periodic metrics reporting
    setInterval(logPerformanceMetrics, CONFIG.METRICS_REPORT_INTERVAL_MS);

    // Increase resource timing buffer size
    if (performance.setResourceTimingBufferSize) {
      performance.setResourceTimingBufferSize(CONFIG.RESOURCE_TIMING_BUFFER_SIZE);
    }

    log('info', 'Performance monitoring initialized');
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Initialize performance module
   */
  function init() {
    try {
      log('info', 'Initializing performance module');

      createPerformanceMark('performance-init-start');

      // Initialize lazy loading
      initLazyLoading();

      // Initialize smooth scrolling
      initSmoothScrolling();

      // Initialize performance monitoring
      initPerformanceMonitoring();

      createPerformanceMark('performance-init-end');
      measurePerformance('performance-init', 'performance-init-start', 'performance-init-end');

      log('info', 'Performance module initialized successfully');

    } catch (error) {
      log('error', 'Performance module initialization failed', {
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

  // Expose public API
  if (typeof window !== 'undefined') {
    window.performanceModule = {
      getMetrics: getPerformanceMetrics,
      optimizeUnsplashURL,
      refresh: init,
      getState: () => ({
        isMonitoring: state.isMonitoring,
        lazyImagesCount: state.lazyImages.size,
        loadedImagesCount: state.loadedImages.size,
        failedImagesCount: state.failedImages.size,
      }),
    };
  }

})();