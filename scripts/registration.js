/**
 * Registration Form Module
 * Handles form validation, submission, and integration with Formspree service
 * Implements accessibility features and comprehensive error handling
 * 
 * @module registration
 */

(function initRegistration() {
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
    STORAGE_KEY: 'techconf_registration_draft',
  });

  const SELECTORS = Object.freeze({
    REGISTRATION_FORM: '#registration-form',
    NAME_INPUT: '#registration-name',
    EMAIL_INPUT: '#registration-email',
    COMPANY_INPUT: '#registration-company',
    TICKET_SELECT: '#registration-ticket',
    SUBMIT_BUTTON: '[data-submit-registration]',
    FORM_MESSAGE: '[data-form-message]',
    FORM_FIELDS: '[data-field]',
    FIELD_ERROR: '[data-field-error]',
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
  });

  const ARIA = Object.freeze({
    INVALID: 'aria-invalid',
    DESCRIBEDBY: 'aria-describedby',
    LIVE: 'aria-live',
    BUSY: 'aria-busy',
  });

  const VALIDATION_RULES = Object.freeze({
    name: {
      required: true,
      minLength: 2,
      maxLength: 100,
      pattern: /^[a-zA-Z\s'-]+$/,
      message: 'Please enter a valid name (2-100 characters, letters only)',
    },
    email: {
      required: true,
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      maxLength: 254,
      message: 'Please enter a valid email address',
    },
    company: {
      required: false,
      minLength: 2,
      maxLength: 100,
      message: 'Company name must be 2-100 characters',
    },
    ticket: {
      required: true,
      validOptions: ['early-bird', 'regular', 'vip'],
      message: 'Please select a ticket type',
    },
  });

  const TICKET_TYPES = Object.freeze({
    'early-bird': { label: 'Early Bird', price: 299 },
    'regular': { label: 'Regular', price: 399 },
    'vip': { label: 'VIP', price: 599 },
  });

  // ============================================
  // State Management
  // ============================================

  const state = {
    form: null,
    fields: new Map(),
    validationState: new Map(),
    isSubmitting: false,
    submitAttempts: 0,
    lastSubmitTime: null,
    draftSaveTimeout: null,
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
      module: 'registration',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Registration]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Registration]', message, logData);
    } else {
      console.log('[Registration]', message, logData);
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
   * @param {boolean} allowBasicFormatting - Allow basic HTML tags
   * @returns {string} Sanitized string
   */
  function sanitizeHTML(str, allowBasicFormatting = false) {
    if (!str) return '';
    
    const div = document.createElement('div');
    div.textContent = str;
    let sanitized = div.innerHTML;

    if (!allowBasicFormatting) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    }

    return sanitized;
  }

  /**
   * Generate unique ID for error messages
   * @param {string} fieldName - Field name
   * @returns {string} Unique ID
   */
  function generateErrorId(fieldName) {
    return `${fieldName}-error-${Date.now()}`;
  }

  // ============================================
  // Validation Functions
  // ============================================

  /**
   * Validate field value against rules
   * @param {string} fieldName - Field name
   * @param {string} value - Field value
   * @returns {Object} Validation result
   */
  function validateField(fieldName, value) {
    const rules = VALIDATION_RULES[fieldName];
    if (!rules) {
      return { valid: true, error: null };
    }

    const trimmedValue = typeof value === 'string' ? value.trim() : value;

    // Required validation
    if (rules.required && !trimmedValue) {
      return {
        valid: false,
        error: `${fieldName.charAt(0).toUpperCase() + fieldName.slice(1)} is required`,
      };
    }

    // Skip other validations if field is optional and empty
    if (!rules.required && !trimmedValue) {
      return { valid: true, error: null };
    }

    // Length validations
    if (rules.minLength && trimmedValue.length < rules.minLength) {
      return {
        valid: false,
        error: rules.message || `Minimum ${rules.minLength} characters required`,
      };
    }

    if (rules.maxLength && trimmedValue.length > rules.maxLength) {
      return {
        valid: false,
        error: rules.message || `Maximum ${rules.maxLength} characters allowed`,
      };
    }

    // Pattern validation
    if (rules.pattern && !rules.pattern.test(trimmedValue)) {
      return {
        valid: false,
        error: rules.message || 'Invalid format',
      };
    }

    // Valid options validation (for select fields)
    if (rules.validOptions && !rules.validOptions.includes(trimmedValue)) {
      return {
        valid: false,
        error: rules.message || 'Invalid selection',
      };
    }

    return { valid: true, error: null };
  }

  /**
   * Validate entire form
   * @returns {Object} Form validation result
   */
  function validateForm() {
    const errors = new Map();
    let isValid = true;

    state.fields.forEach((field, fieldName) => {
      const value = field.value;
      const result = validateField(fieldName, value);

      if (!result.valid) {
        errors.set(fieldName, result.error);
        isValid = false;
      }

      state.validationState.set(fieldName, result);
    });

    log('info', 'Form validation completed', {
      isValid,
      errorCount: errors.size,
      fields: Array.from(errors.keys()),
    });

    return { isValid, errors };
  }

  /**
   * Update field validation UI
   * @param {HTMLElement} field - Field element
   * @param {Object} validationResult - Validation result
   */
  function updateFieldValidationUI(field, validationResult) {
    const fieldName = field.name;
    const errorContainer = field.parentElement.querySelector(SELECTORS.FIELD_ERROR);

    // Update field classes
    field.classList.toggle(CLASSES.FIELD_VALID, validationResult.valid);
    field.classList.toggle(CLASSES.FIELD_INVALID, !validationResult.valid);
    field.classList.add(CLASSES.FIELD_TOUCHED);

    // Update ARIA attributes
    field.setAttribute(ARIA.INVALID, !validationResult.valid);

    if (!validationResult.valid && validationResult.error) {
      // Show error message
      if (errorContainer) {
        const errorId = generateErrorId(fieldName);
        errorContainer.id = errorId;
        errorContainer.textContent = validationResult.error;
        errorContainer.style.display = 'block';
        field.setAttribute(ARIA.DESCRIBEDBY, errorId);
      }
    } else {
      // Clear error message
      if (errorContainer) {
        errorContainer.textContent = '';
        errorContainer.style.display = 'none';
        field.removeAttribute(ARIA.DESCRIBEDBY);
      }
    }
  }

  /**
   * Handle field validation with debouncing
   * @param {Event} event - Input event
   */
  const handleFieldValidation = debounce((event) => {
    const field = event.target;
    const fieldName = field.name;
    const value = field.value;

    const result = validateField(fieldName, value);
    state.validationState.set(fieldName, result);
    updateFieldValidationUI(field, result);

    // Save draft
    saveDraft();

    log('info', 'Field validated', {
      fieldName,
      valid: result.valid,
      hasError: !!result.error,
    });
  }, CONFIG.VALIDATION_DEBOUNCE_MS);

  // ============================================
  // Draft Management
  // ============================================

  /**
   * Save form data as draft
   */
  function saveDraft() {
    try {
      const formData = {};
      state.fields.forEach((field, fieldName) => {
        formData[fieldName] = field.value;
      });

      localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify({
        data: formData,
        timestamp: Date.now(),
      }));

      log('info', 'Draft saved', { fields: Object.keys(formData) });
    } catch (error) {
      log('warn', 'Failed to save draft', { error: error.message });
    }
  }

  /**
   * Load draft from storage
   * @returns {Object|null} Draft data
   */
  function loadDraft() {
    try {
      const stored = localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!stored) return null;

      const draft = JSON.parse(stored);
      const age = Date.now() - draft.timestamp;

      // Expire drafts older than 24 hours
      if (age > 24 * 60 * 60 * 1000) {
        localStorage.removeItem(CONFIG.STORAGE_KEY);
        return null;
      }

      log('info', 'Draft loaded', { age: `${Math.round(age / 1000)}s` });
      return draft.data;
    } catch (error) {
      log('warn', 'Failed to load draft', { error: error.message });
      return null;
    }
  }

  /**
   * Clear saved draft
   */
  function clearDraft() {
    try {
      localStorage.removeItem(CONFIG.STORAGE_KEY);
      log('info', 'Draft cleared');
    } catch (error) {
      log('warn', 'Failed to clear draft', { error: error.message });
    }
  }

  /**
   * Restore draft to form
   * @param {Object} draftData - Draft data
   */
  function restoreDraft(draftData) {
    if (!draftData) return;

    state.fields.forEach((field, fieldName) => {
      if (draftData[fieldName]) {
        field.value = draftData[fieldName];
      }
    });

    log('info', 'Draft restored to form');
  }

  // ============================================
  // Form Submission
  // ============================================

  /**
   * Display form message
   * @param {string} type - Message type (success/error)
   * @param {string} message - Message text
   */
  function displayFormMessage(type, message) {
    const messageContainer = document.querySelector(SELECTORS.FORM_MESSAGE);
    if (!messageContainer) return;

    messageContainer.className = `form-message ${type} ${CLASSES.MESSAGE_VISIBLE}`;
    messageContainer.textContent = message;
    messageContainer.setAttribute(ARIA.LIVE, 'polite');
    messageContainer.style.display = 'block';

    // Scroll message into view
    messageContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    log('info', 'Form message displayed', { type, message });
  }

  /**
   * Clear form message
   */
  function clearFormMessage() {
    const messageContainer = document.querySelector(SELECTORS.FORM_MESSAGE);
    if (!messageContainer) return;

    messageContainer.className = 'form-message';
    messageContainer.textContent = '';
    messageContainer.style.display = 'none';
  }

  /**
   * Set form loading state
   * @param {boolean} isLoading - Loading state
   */
  function setFormLoadingState(isLoading) {
    const submitButton = document.querySelector(SELECTORS.SUBMIT_BUTTON);
    
    if (isLoading) {
      state.form.classList.add(CLASSES.FORM_SUBMITTING);
      submitButton.classList.add(CLASSES.BUTTON_LOADING);
      submitButton.disabled = true;
      submitButton.setAttribute(ARIA.BUSY, 'true');
      submitButton.textContent = 'Submitting...';

      // Disable all form fields
      state.fields.forEach(field => {
        field.disabled = true;
      });
    } else {
      state.form.classList.remove(CLASSES.FORM_SUBMITTING);
      submitButton.classList.remove(CLASSES.BUTTON_LOADING);
      submitButton.disabled = false;
      submitButton.setAttribute(ARIA.BUSY, 'false');
      submitButton.textContent = 'Register Now';

      // Re-enable all form fields
      state.fields.forEach(field => {
        field.disabled = false;
      });
    }
  }

  /**
   * Submit form data to Formspree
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
   * Handle form submission with retry logic
   * @param {Event} event - Submit event
   */
  async function handleFormSubmit(event) {
    event.preventDefault();

    if (state.isSubmitting) {
      log('warn', 'Form submission already in progress');
      return;
    }

    // Clear previous messages
    clearFormMessage();

    // Validate form
    const validation = validateForm();
    if (!validation.isValid) {
      displayFormMessage('error', 'Please correct the errors in the form');
      
      // Update UI for all invalid fields
      validation.errors.forEach((error, fieldName) => {
        const field = state.fields.get(fieldName);
        if (field) {
          updateFieldValidationUI(field, { valid: false, error });
        }
      });

      // Focus first invalid field
      const firstInvalidField = Array.from(state.fields.values())
        .find(field => validation.errors.has(field.name));
      if (firstInvalidField) {
        firstInvalidField.focus();
      }

      return;
    }

    state.isSubmitting = true;
    state.submitAttempts = 0;
    setFormLoadingState(true);

    const formData = new FormData(state.form);

    // Add metadata
    formData.append('_subject', 'TechConf 2026 Registration');
    formData.append('_timestamp', new Date().toISOString());

    log('info', 'Form submission started', {
      fields: Array.from(formData.keys()),
    });

    // Retry logic
    let lastError = null;
    for (let attempt = 0; attempt <= CONFIG.MAX_RETRY_ATTEMPTS; attempt++) {
      try {
        if (attempt > 0) {
          log('info', 'Retrying form submission', { attempt });
          await new Promise(resolve => setTimeout(resolve, CONFIG.RETRY_DELAY_MS * attempt));
        }

        state.submitAttempts = attempt + 1;
        const result = await submitToFormspree(formData);

        // Success
        state.isSubmitting = false;
        setFormLoadingState(false);
        state.form.classList.add(CLASSES.FORM_SUCCESS);

        displayFormMessage(
          'success',
          'Thank you for registering! Check your email for confirmation details.'
        );

        // Reset form
        state.form.reset();
        clearDraft();

        // Clear validation states
        state.validationState.clear();
        state.fields.forEach(field => {
          field.classList.remove(CLASSES.FIELD_VALID, CLASSES.FIELD_INVALID, CLASSES.FIELD_TOUCHED);
          field.removeAttribute(ARIA.INVALID);
          field.removeAttribute(ARIA.DESCRIBEDBY);
        });

        log('info', 'Form submission successful', {
          attempts: state.submitAttempts,
          result,
        });

        return;

      } catch (error) {
        lastError = error;
        log('warn', 'Form submission attempt failed', {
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
    displayFormMessage(
      'error',
      `Registration failed: ${errorMessage}. Please try again or contact support.`
    );

    log('error', 'Form submission failed after all retries', {
      attempts: state.submitAttempts,
      error: lastError?.message,
      stack: lastError?.stack,
    });
  }

  /**
   * Reset form to initial state
   */
  function resetForm() {
    if (!state.form) return;

    state.form.reset();
    state.form.classList.remove(CLASSES.FORM_SUCCESS, CLASSES.FORM_ERROR);
    
    clearFormMessage();
    clearDraft();

    state.validationState.clear();
    state.fields.forEach(field => {
      field.classList.remove(CLASSES.FIELD_VALID, CLASSES.FIELD_INVALID, CLASSES.FIELD_TOUCHED);
      field.removeAttribute(ARIA.INVALID);
      field.removeAttribute(ARIA.DESCRIBEDBY);

      const errorContainer = field.parentElement.querySelector(SELECTORS.FIELD_ERROR);
      if (errorContainer) {
        errorContainer.textContent = '';
        errorContainer.style.display = 'none';
      }
    });

    log('info', 'Form reset');
  }

  // ============================================
  // Event Listeners Setup
  // ============================================

  /**
   * Attach all event listeners
   */
  function attachEventListeners() {
    if (!state.form) return;

    // Form submission
    state.form.addEventListener('submit', handleFormSubmit);

    // Field validation
    state.fields.forEach(field => {
      field.addEventListener('input', handleFieldValidation);
      field.addEventListener('blur', (event) => {
        const fieldName = event.target.name;
        const value = event.target.value;
        const result = validateField(fieldName, value);
        updateFieldValidationUI(event.target, result);
      });
    });

    // Prevent accidental navigation
    window.addEventListener('beforeunload', (event) => {
      if (state.isSubmitting) {
        event.preventDefault();
        event.returnValue = '';
      }
    });

    log('info', 'Event listeners attached', {
      fieldCount: state.fields.size,
    });
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Initialize registration form
   */
  function init() {
    try {
      log('info', 'Initializing registration module');

      // Find form element
      state.form = document.querySelector(SELECTORS.REGISTRATION_FORM);
      if (!state.form) {
        log('warn', 'Registration form not found, module will not initialize');
        return;
      }

      // Collect form fields
      const nameField = document.querySelector(SELECTORS.NAME_INPUT);
      const emailField = document.querySelector(SELECTORS.EMAIL_INPUT);
      const companyField = document.querySelector(SELECTORS.COMPANY_INPUT);
      const ticketField = document.querySelector(SELECTORS.TICKET_SELECT);

      if (!nameField || !emailField || !ticketField) {
        log('error', 'Required form fields not found');
        return;
      }

      state.fields.set('name', nameField);
      state.fields.set('email', emailField);
      if (companyField) state.fields.set('company', companyField);
      state.fields.set('ticket', ticketField);

      // Attach event listeners
      attachEventListeners();

      // Load and restore draft
      const draft = loadDraft();
      if (draft) {
        restoreDraft(draft);
      }

      log('info', 'Registration module initialized successfully', {
        fieldCount: state.fields.size,
        hasDraft: !!draft,
      });

    } catch (error) {
      log('error', 'Registration initialization failed', {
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
    window.registrationModule = {
      validateForm,
      resetForm,
      saveDraft,
      clearDraft,
      getState: () => ({
        isSubmitting: state.isSubmitting,
        fieldCount: state.fields.size,
        validationState: Object.fromEntries(state.validationState),
      }),
      refresh: init,
    };
  }

})();