/**
 * Footer Module
 * Handles newsletter signup form validation, submission, and accessibility features
 * Implements comprehensive error handling and integration with form service
 * 
 * @module footer
 */

(function initFooter() {
  'use strict';

  // ============================================
  // Configuration and Constants
  // ============================================

  const CONFIG = Object.freeze({
    FORMSPREE_ENDPOINT: 'https://formspree.io/f/YOUR_FORM_ID',
    VALIDATION_DEBOUNCE_MS: 300,
    SUBMISSION_TIMEOUT_MS: 10000,
    MAX_RETRY_ATTEMPTS: 2,
    RETRY_DELAY_MS: 1000,
    STORAGE_KEY: 'techconf_newsletter_draft',
    MAP_LOAD_TIMEOUT_MS: 5000,
  });

  const SELECTORS = Object.freeze({
    NEWSLETTER_FORM: '#newsletter-form',
    NEWSLETTER_EMAIL: '#newsletter-email',
    NEWSLETTER_SUBMIT: '[data-submit-newsletter]',
    NEWSLETTER_MESSAGE: '[data-newsletter-message]',
    NEWSLETTER_FIELD: '[data-newsletter-field]',
    NEWSLETTER_ERROR: '[data-newsletter-error]',
    VENUE_MAP: '#venue-map',
    SOCIAL_LINKS: '[data-social-link]',
    FOOTER_LINKS: 'footer a',
  });

  const CLASSES = Object.freeze({
    FIELD_VALID: 'field-valid',
    FIELD_INVALID: 'field-invalid',
    FIELD_TOUCHED: 'field-touched',
    FORM_SUBMITTING: 'form-submitting',
    FORM_SUCCESS: 'form-success',
    FORM_ERROR: 'form-error',
    MESSAGE_VISIBLE: 'message-visible',
    BUTTON_LOADING: 'button-loading',
    MAP_LOADED: 'map-loaded',
    MAP_ERROR: 'map-error',
  });

  const ARIA = Object.freeze({
    INVALID: 'aria-invalid',
    DESCRIBEDBY: 'aria-describedby',
    LIVE: 'aria-live',
    BUSY: 'aria-busy',
  });

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const EMAIL_MAX_LENGTH = 254;

  // ============================================
  // State Management
  // ============================================

  const state = {
    form: null,
    emailField: null,
    submitButton: null,
    messageContainer: null,
    isSubmitting: false,
    submitAttempts: 0,
    isValid: false,
    mapLoaded: false,
    mapLoadAttempts: 0,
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
      module: 'footer',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Footer]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Footer]', message, logData);
    } else {
      console.log('[Footer]', message, logData);
    }
  }

  /**
   * Debounce function execution
   * @param {Function} func - Function to debounce
   * @param {number} wait - Wait time in ms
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
   * Sanitize HTML string
   * @param {string} str - String to sanitize
   * @returns {string} Sanitized string
   */
  function sanitizeHTML(str) {
    if (!str) return '';
    
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * Generate unique ID for error messages
   * @returns {string} Unique ID
   */
  function generateErrorId() {
    return `newsletter-error-${Date.now()}`;
  }

  // ============================================
  // Validation Functions
  // ============================================

  /**
   * Validate email address
   * @param {string} email - Email to validate
   * @returns {Object} Validation result
   */
  function validateEmail(email) {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      return {
        valid: false,
        error: 'Email address is required',
      };
    }

    if (trimmedEmail.length > EMAIL_MAX_LENGTH) {
      return {
        valid: false,
        error: `Email address must be ${EMAIL_MAX_LENGTH} characters or less`,
      };
    }

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      return {
        valid: false,
        error: 'Please enter a valid email address',
      };
    }

    // Additional validation checks
    const parts = trimmedEmail.split('@');
    if (parts.length !== 2) {
      return {
        valid: false,
        error: 'Please enter a valid email address',
      };
    }

    const [localPart, domain] = parts;
    
    if (localPart.length === 0 || localPart.length > 64) {
      return {
        valid: false,
        error: 'Invalid email format',
      };
    }

    if (domain.length === 0 || domain.length > 255) {
      return {
        valid: false,
        error: 'Invalid email domain',
      };
    }

    if (!domain.includes('.')) {
      return {
        valid: false,
        error: 'Email domain must include a top-level domain',
      };
    }

    return { valid: true, error: null };
  }

  /**
   * Update field validation UI
   * @param {Object} validationResult - Validation result
   */
  function updateFieldValidationUI(validationResult) {
    if (!state.emailField) return;

    const errorContainer = document.querySelector(SELECTORS.NEWSLETTER_ERROR);

    // Update field classes
    state.emailField.classList.toggle(CLASSES.FIELD_VALID, validationResult.valid);
    state.emailField.classList.toggle(CLASSES.FIELD_INVALID, !validationResult.valid);
    state.emailField.classList.add(CLASSES.FIELD_TOUCHED);

    // Update ARIA attributes
    state.emailField.setAttribute(ARIA.INVALID, !validationResult.valid);

    if (!validationResult.valid && validationResult.error) {
      // Show error message
      if (errorContainer) {
        const errorId = generateErrorId();
        errorContainer.id = errorId;
        errorContainer.textContent = validationResult.error;
        errorContainer.style.display = 'block';
        state.emailField.setAttribute(ARIA.DESCRIBEDBY, errorId);
      }
    } else {
      // Clear error message
      if (errorContainer) {
        errorContainer.textContent = '';
        errorContainer.style.display = 'none';
        state.emailField.removeAttribute(ARIA.DESCRIBEDBY);
      }
    }

    state.isValid = validationResult.valid;
  }

  /**
   * Handle field validation with debouncing
   * @param {Event} event - Input event
   */
  const handleFieldValidation = debounce((event) => {
    const email = event.target.value;
    const result = validateEmail(email);
    updateFieldValidationUI(result);

    log('info', 'Email field validated', {
      valid: result.valid,
      hasError: !!result.error,
    });
  }, CONFIG.VALIDATION_DEBOUNCE_MS);

  // ============================================
  // Form Message Display
  // ============================================

  /**
   * Display newsletter message
   * @param {string} type - Message type (success/error)
   * @param {string} message - Message text
   */
  function displayNewsletterMessage(type, message) {
    if (!state.messageContainer) return;

    state.messageContainer.className = `newsletter-message ${type} ${CLASSES.MESSAGE_VISIBLE}`;
    state.messageContainer.textContent = message;
    state.messageContainer.setAttribute(ARIA.LIVE, 'polite');
    state.messageContainer.style.display = 'block';

    // Scroll message into view
    state.messageContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    log('info', 'Newsletter message displayed', { type, message });
  }

  /**
   * Clear newsletter message
   */
  function clearNewsletterMessage() {
    if (!state.messageContainer) return;

    state.messageContainer.className = 'newsletter-message';
    state.messageContainer.textContent = '';
    state.messageContainer.style.display = 'none';
  }

  // ============================================
  // Form Loading State
  // ============================================

  /**
   * Set form loading state
   * @param {boolean} isLoading - Loading state
   */
  function setFormLoadingState(isLoading) {
    if (!state.form || !state.submitButton || !state.emailField) return;

    if (isLoading) {
      state.form.classList.add(CLASSES.FORM_SUBMITTING);
      state.submitButton.classList.add(CLASSES.BUTTON_LOADING);
      state.submitButton.disabled = true;
      state.submitButton.setAttribute(ARIA.BUSY, 'true');
      state.emailField.disabled = true;

      const buttonText = state.submitButton.querySelector('.button-text');
      if (buttonText) {
        buttonText.textContent = 'Subscribing...';
      }
    } else {
      state.form.classList.remove(CLASSES.FORM_SUBMITTING);
      state.submitButton.classList.remove(CLASSES.BUTTON_LOADING);
      state.submitButton.disabled = false;
      state.submitButton.setAttribute(ARIA.BUSY, 'false');
      state.emailField.disabled = false;

      const buttonText = state.submitButton.querySelector('.button-text');
      if (buttonText) {
        buttonText.textContent = 'Subscribe';
      }
    }
  }

  // ============================================
  // Form Submission
  // ============================================

  /**
   * Submit newsletter data to Formspree
   * @param {FormData} formData - Form data
   * @returns {Promise<Object>} Submission result
   */
  async function submitToFormspree(formData) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.SUBMISSION_TIMEOUT_MS);

    try {
      const response = await fetch(CONFIG.FORMSPREE_ENDPOINT, {
        method: 'POST',
        body: formData,
        headers: {
          'Accept': 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return { success: true, data: result };

    } catch (error) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new Error('Request timeout - please try again');
      }

      throw error;
    }
  }

  /**
   * Handle newsletter form submission
   * @param {Event} event - Submit event
   */
  async function handleNewsletterSubmit(event) {
    event.preventDefault();

    if (state.isSubmitting) {
      log('warn', 'Newsletter submission already in progress');
      return;
    }

    // Clear previous messages
    clearNewsletterMessage();

    // Validate email
    const email = state.emailField.value;
    const validation = validateEmail(email);

    if (!validation.valid) {
      updateFieldValidationUI(validation);
      displayNewsletterMessage('error', validation.error);
      state.emailField.focus();
      return;
    }

    state.isSubmitting = true;
    state.submitAttempts = 0;
    setFormLoadingState(true);

    const formData = new FormData(state.form);
    formData.append('_subject', 'TechConf 2026 Newsletter Subscription');
    formData.append('_timestamp', new Date().toISOString());
    formData.append('_type', 'newsletter');

    log('info', 'Newsletter submission started', {
      email: email.substring(0, 3) + '***',
    });

    // Retry logic
    let lastError = null;
    for (let attempt = 0; attempt <= CONFIG.MAX_RETRY_ATTEMPTS; attempt++) {
      try {
        if (attempt > 0) {
          log('info', 'Retrying newsletter submission', { attempt });
          await new Promise(resolve => setTimeout(resolve, CONFIG.RETRY_DELAY_MS * attempt));
        }

        state.submitAttempts = attempt + 1;
        const result = await submitToFormspree(formData);

        // Success
        state.isSubmitting = false;
        setFormLoadingState(false);
        state.form.classList.add(CLASSES.FORM_SUCCESS);

        displayNewsletterMessage(
          'success',
          'Thank you for subscribing! Check your email to confirm your subscription.'
        );

        // Reset form
        state.form.reset();
        state.emailField.classList.remove(CLASSES.FIELD_VALID, CLASSES.FIELD_INVALID, CLASSES.FIELD_TOUCHED);
        state.emailField.removeAttribute(ARIA.INVALID);
        state.emailField.removeAttribute(ARIA.DESCRIBEDBY);
        state.isValid = false;

        log('info', 'Newsletter submission successful', {
          attempts: state.submitAttempts,
          result,
        });

        return;

      } catch (error) {
        lastError = error;
        log('warn', 'Newsletter submission attempt failed', {
          attempt: attempt + 1,
          error: error.message,
        });
      }
    }

    // All attempts failed
    state.isSubmitting = false;
    setFormLoadingState(false);
    state.form.classList.add(CLASSES.FORM_ERROR);

    const errorMessage = lastError?.message || 'An unexpected error occurred';
    displayNewsletterMessage(
      'error',
      `Subscription failed: ${errorMessage}. Please try again later.`
    );

    log('error', 'Newsletter submission failed after all retries', {
      attempts: state.submitAttempts,
      error: lastError?.message,
      stack: lastError?.stack,
    });
  }

  // ============================================
  // Map Loading
  // ============================================

  /**
   * Handle map iframe load
   */
  function handleMapLoad() {
    const mapIframe = document.querySelector(SELECTORS.VENUE_MAP);
    if (!mapIframe) return;

    state.mapLoaded = true;
    mapIframe.classList.add(CLASSES.MAP_LOADED);

    log('info', 'Venue map loaded successfully', {
      attempts: state.mapLoadAttempts,
    });
  }

  /**
   * Handle map iframe error
   */
  function handleMapError() {
    const mapIframe = document.querySelector(SELECTORS.VENUE_MAP);
    if (!mapIframe) return;

    mapIframe.classList.add(CLASSES.MAP_ERROR);

    log('error', 'Venue map failed to load', {
      attempts: state.mapLoadAttempts,
    });
  }

  /**
   * Initialize map loading with timeout
   */
  function initMapLoading() {
    const mapIframe = document.querySelector(SELECTORS.VENUE_MAP);
    if (!mapIframe) {
      log('info', 'Venue map iframe not found');
      return;
    }

    state.mapLoadAttempts++;

    // Set timeout for map loading
    const mapTimeout = setTimeout(() => {
      if (!state.mapLoaded) {
        log('warn', 'Venue map load timeout', {
          timeout: CONFIG.MAP_LOAD_TIMEOUT_MS,
        });
        handleMapError();
      }
    }, CONFIG.MAP_LOAD_TIMEOUT_MS);

    mapIframe.addEventListener('load', () => {
      clearTimeout(mapTimeout);
      handleMapLoad();
    });

    mapIframe.addEventListener('error', () => {
      clearTimeout(mapTimeout);
      handleMapError();
    });

    log('info', 'Map loading initialized');
  }

  // ============================================
  // Social Links Tracking
  // ============================================

  /**
   * Track social link clicks
   * @param {Event} event - Click event
   */
  function handleSocialLinkClick(event) {
    const link = event.currentTarget;
    const platform = link.getAttribute('data-social-link');
    const href = link.getAttribute('href');

    log('info', 'Social link clicked', {
      platform,
      href,
    });

    // Add analytics tracking here if needed
  }

  /**
   * Initialize social links tracking
   */
  function initSocialLinks() {
    const socialLinks = document.querySelectorAll(SELECTORS.SOCIAL_LINKS);
    
    socialLinks.forEach(link => {
      link.addEventListener('click', handleSocialLinkClick);
    });

    log('info', 'Social links initialized', {
      count: socialLinks.length,
    });
  }

  // ============================================
  // Footer Links Accessibility
  // ============================================

  /**
   * Enhance footer links accessibility
   */
  function enhanceFooterLinksAccessibility() {
    const footerLinks = document.querySelectorAll(SELECTORS.FOOTER_LINKS);

    footerLinks.forEach(link => {
      // Add external link indicators
      if (link.hostname !== window.location.hostname) {
        link.setAttribute('rel', 'noopener noreferrer');
        link.setAttribute('target', '_blank');
        
        // Add screen reader text for external links
        const srText = document.createElement('span');
        srText.className = 'sr-only';
        srText.textContent = ' (opens in new tab)';
        link.appendChild(srText);
      }
    });

    log('info', 'Footer links accessibility enhanced', {
      count: footerLinks.length,
    });
  }

  // ============================================
  // Event Listeners Setup
  // ============================================

  /**
   * Attach all event listeners
   */
  function attachEventListeners() {
    if (!state.form || !state.emailField) return;

    // Form submission
    state.form.addEventListener('submit', handleNewsletterSubmit);

    // Email validation
    state.emailField.addEventListener('input', handleFieldValidation);
    state.emailField.addEventListener('blur', () => {
      const email = state.emailField.value;
      const result = validateEmail(email);
      updateFieldValidationUI(result);
    });

    // Prevent accidental navigation during submission
    window.addEventListener('beforeunload', (event) => {
      if (state.isSubmitting) {
        event.preventDefault();
        event.returnValue = '';
      }
    });

    log('info', 'Newsletter event listeners attached');
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Initialize footer module
   */
  function init() {
    try {
      log('info', 'Initializing footer module');

      // Find newsletter form elements
      state.form = document.querySelector(SELECTORS.NEWSLETTER_FORM);
      state.emailField = document.querySelector(SELECTORS.NEWSLETTER_EMAIL);
      state.submitButton = document.querySelector(SELECTORS.NEWSLETTER_SUBMIT);
      state.messageContainer = document.querySelector(SELECTORS.NEWSLETTER_MESSAGE);

      // Initialize newsletter form if present
      if (state.form && state.emailField && state.submitButton) {
        attachEventListeners();
        log('info', 'Newsletter form initialized');
      } else {
        log('info', 'Newsletter form not found, skipping initialization');
      }

      // Initialize map loading
      initMapLoading();

      // Initialize social links tracking
      initSocialLinks();

      // Enhance footer links accessibility
      enhanceFooterLinksAccessibility();

      log('info', 'Footer module initialized successfully');

    } catch (error) {
      log('error', 'Footer initialization failed', {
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
    window.footerModule = {
      validateEmail,
      getState: () => ({
        isSubmitting: state.isSubmitting,
        isValid: state.isValid,
        mapLoaded: state.mapLoaded,
      }),
      refresh: init,
    };
  }

})();