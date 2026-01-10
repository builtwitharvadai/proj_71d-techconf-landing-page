/**
 * Modal Module
 * Handles modal functionality for speaker details including accessibility,
 * keyboard navigation, focus management, and user interactions
 * 
 * @module modal
 * @requires IntersectionObserver API
 */

(function initModal() {
  'use strict';

  // ============================================
  // Configuration and Constants
  // ============================================

  const CONFIG = Object.freeze({
    ANIMATION_DURATION: 300,
    FOCUS_TRAP_SELECTOR: 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])',
    ESCAPE_KEY: 'Escape',
    TAB_KEY: 'Tab',
    MODAL_OPEN_CLASS: 'modal-open',
    BACKDROP_OPACITY_TRANSITION: 200,
  });

  const SELECTORS = Object.freeze({
    MODAL: '[data-modal]',
    MODAL_TRIGGER: '[data-modal-trigger]',
    MODAL_CLOSE: '[data-modal-close]',
    MODAL_BACKDROP: '.modal-backdrop',
    MODAL_CONTENT: '.modal-content',
    SPEAKER_CARD: '[data-speaker-id]',
  });

  const CLASSES = Object.freeze({
    MODAL_OPEN: 'modal-open',
    MODAL_ACTIVE: 'modal-active',
    MODAL_CLOSING: 'modal-closing',
    BACKDROP_VISIBLE: 'backdrop-visible',
  });

  const ARIA = Object.freeze({
    HIDDEN: 'aria-hidden',
    MODAL: 'aria-modal',
    LABELLEDBY: 'aria-labelledby',
    DESCRIBEDBY: 'aria-describedby',
    EXPANDED: 'aria-expanded',
  });

  // ============================================
  // State Management
  // ============================================

  const state = {
    activeModal: null,
    previousFocusElement: null,
    isModalOpen: false,
    focusableElements: [],
    firstFocusableElement: null,
    lastFocusableElement: null,
    isClosing: false,
  };

  // ============================================
  // DOM Element References
  // ============================================

  let elements = {
    modals: [],
    triggers: [],
    closeButtons: [],
    backdrops: [],
  };

  // ============================================
  // Utility Functions
  // ============================================

  /**
   * Log structured message with context
   * @param {string} level - Log level (info, warn, error)
   * @param {string} message - Log message
   * @param {Object} context - Additional context data
   */
  function log(level, message, context = {}) {
    const logData = {
      timestamp: new Date().toISOString(),
      module: 'modal',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Modal]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Modal]', message, logData);
    } else {
      console.log('[Modal]', message, logData);
    }
  }

  /**
   * Get all focusable elements within a container
   * @param {HTMLElement} container - Container element
   * @returns {HTMLElement[]} Array of focusable elements
   */
  function getFocusableElements(container) {
    if (!container) return [];

    return Array.from(
      container.querySelectorAll(CONFIG.FOCUS_TRAP_SELECTOR)
    ).filter(el => {
      return !el.hasAttribute('disabled') && 
             el.offsetParent !== null &&
             !el.hasAttribute('inert');
    });
  }

  /**
   * Update focusable elements cache for active modal
   */
  function updateFocusableElements() {
    if (!state.activeModal) return;

    state.focusableElements = getFocusableElements(state.activeModal);
    state.firstFocusableElement = state.focusableElements[0];
    state.lastFocusableElement = 
      state.focusableElements[state.focusableElements.length - 1];

    log('info', 'Focusable elements updated', {
      count: state.focusableElements.length,
    });
  }

  /**
   * Trap focus within modal
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleFocusTrap(event) {
    if (!state.isModalOpen || !state.activeModal) return;
    if (event.key !== CONFIG.TAB_KEY) return;

    if (state.focusableElements.length === 0) {
      event.preventDefault();
      return;
    }

    if (event.shiftKey) {
      if (document.activeElement === state.firstFocusableElement) {
        event.preventDefault();
        state.lastFocusableElement?.focus();
      }
    } else {
      if (document.activeElement === state.lastFocusableElement) {
        event.preventDefault();
        state.firstFocusableElement?.focus();
      }
    }
  }

  /**
   * Handle escape key to close modal
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleEscapeKey(event) {
    if (event.key === CONFIG.ESCAPE_KEY && state.isModalOpen) {
      closeModal();
    }
  }

  // ============================================
  // Modal Content Management
  // ============================================

  /**
   * Populate modal with speaker data
   * @param {HTMLElement} modal - Modal element
   * @param {string} speakerId - Speaker ID
   */
  function populateModalContent(modal, speakerId) {
    const speakerCard = document.querySelector(`[data-speaker-id="${speakerId}"]`);
    
    if (!speakerCard) {
      log('warn', 'Speaker card not found', { speakerId });
      return;
    }

    try {
      const speakerName = speakerCard.querySelector('.speaker-name')?.textContent || '';
      const speakerTitle = speakerCard.querySelector('.speaker-title')?.textContent || '';
      const speakerCompany = speakerCard.querySelector('.speaker-company')?.textContent || '';
      const speakerImage = speakerCard.querySelector('.speaker-image')?.src || '';
      const speakerBio = speakerCard.dataset.speakerBio || '';
      const speakerTopics = speakerCard.dataset.speakerTopics || '';

      const modalTitle = modal.querySelector('.modal-title');
      const modalImage = modal.querySelector('.modal-speaker-image');
      const modalSubtitle = modal.querySelector('.modal-subtitle');
      const modalBio = modal.querySelector('.modal-bio');
      const modalTopics = modal.querySelector('.modal-topics');

      if (modalTitle) modalTitle.textContent = speakerName;
      if (modalImage) {
        modalImage.src = speakerImage;
        modalImage.alt = `${speakerName} profile photo`;
      }
      if (modalSubtitle) {
        modalSubtitle.textContent = `${speakerTitle}${speakerCompany ? ` at ${speakerCompany}` : ''}`;
      }
      if (modalBio) modalBio.textContent = speakerBio;
      if (modalTopics && speakerTopics) {
        modalTopics.textContent = speakerTopics;
      }

      log('info', 'Modal content populated', { speakerId, speakerName });
    } catch (error) {
      log('error', 'Failed to populate modal content', {
        speakerId,
        error: error.message,
        stack: error.stack,
      });
    }
  }

  // ============================================
  // Modal Open/Close Operations
  // ============================================

  /**
   * Open modal with animation and accessibility setup
   * @param {string} modalId - Modal ID to open
   * @param {string} speakerId - Speaker ID for content
   */
  function openModal(modalId, speakerId) {
    if (state.isModalOpen || state.isClosing) {
      log('warn', 'Modal operation in progress', { modalId });
      return;
    }

    const modal = document.querySelector(`[data-modal="${modalId}"]`);
    
    if (!modal) {
      log('error', 'Modal not found', { modalId });
      return;
    }

    try {
      // Store current focus element
      state.previousFocusElement = document.activeElement;

      // Populate modal content
      if (speakerId) {
        populateModalContent(modal, speakerId);
      }

      // Set state
      state.activeModal = modal;
      state.isModalOpen = true;

      // Update DOM
      document.body.classList.add(CLASSES.MODAL_OPEN);
      modal.classList.add(CLASSES.MODAL_ACTIVE);
      modal.setAttribute(ARIA.HIDDEN, 'false');
      modal.setAttribute(ARIA.MODAL, 'true');

      // Show backdrop
      const backdrop = modal.querySelector(SELECTORS.MODAL_BACKDROP);
      if (backdrop) {
        setTimeout(() => {
          backdrop.classList.add(CLASSES.BACKDROP_VISIBLE);
        }, 10);
      }

      // Setup focus trap
      updateFocusableElements();

      // Focus first element or modal itself
      setTimeout(() => {
        if (state.firstFocusableElement) {
          state.firstFocusableElement.focus();
        } else {
          modal.focus();
        }
      }, CONFIG.ANIMATION_DURATION);

      // Add event listeners
      document.addEventListener('keydown', handleFocusTrap);
      document.addEventListener('keydown', handleEscapeKey);

      log('info', 'Modal opened', { modalId, speakerId });
    } catch (error) {
      log('error', 'Failed to open modal', {
        modalId,
        error: error.message,
        stack: error.stack,
      });
      
      // Cleanup on error
      state.isModalOpen = false;
      state.activeModal = null;
    }
  }

  /**
   * Close active modal with animation
   */
  function closeModal() {
    if (!state.isModalOpen || !state.activeModal || state.isClosing) {
      return;
    }

    const modal = state.activeModal;
    state.isClosing = true;

    try {
      // Add closing class for animation
      modal.classList.add(CLASSES.MODAL_CLOSING);

      // Hide backdrop
      const backdrop = modal.querySelector(SELECTORS.MODAL_BACKDROP);
      if (backdrop) {
        backdrop.classList.remove(CLASSES.BACKDROP_VISIBLE);
      }

      // Wait for animation to complete
      setTimeout(() => {
        // Remove classes
        modal.classList.remove(CLASSES.MODAL_ACTIVE, CLASSES.MODAL_CLOSING);
        modal.setAttribute(ARIA.HIDDEN, 'true');
        modal.removeAttribute(ARIA.MODAL);
        document.body.classList.remove(CLASSES.MODAL_OPEN);

        // Restore focus
        if (state.previousFocusElement && typeof state.previousFocusElement.focus === 'function') {
          state.previousFocusElement.focus();
        }

        // Remove event listeners
        document.removeEventListener('keydown', handleFocusTrap);
        document.removeEventListener('keydown', handleEscapeKey);

        // Reset state
        state.activeModal = null;
        state.isModalOpen = false;
        state.isClosing = false;
        state.previousFocusElement = null;
        state.focusableElements = [];
        state.firstFocusableElement = null;
        state.lastFocusableElement = null;

        log('info', 'Modal closed');
      }, CONFIG.ANIMATION_DURATION);

    } catch (error) {
      log('error', 'Failed to close modal', {
        error: error.message,
        stack: error.stack,
      });
      
      // Force cleanup on error
      state.isModalOpen = false;
      state.isClosing = false;
      state.activeModal = null;
    }
  }

  // ============================================
  // Event Handlers
  // ============================================

  /**
   * Handle modal trigger click
   * @param {Event} event - Click event
   */
  function handleTriggerClick(event) {
    event.preventDefault();
    
    const trigger = event.currentTarget;
    const modalId = trigger.dataset.modalTrigger;
    const speakerId = trigger.dataset.speakerId || 
                     trigger.closest('[data-speaker-id]')?.dataset.speakerId;

    if (!modalId) {
      log('warn', 'Modal trigger missing data-modal-trigger attribute');
      return;
    }

    openModal(modalId, speakerId);
  }

  /**
   * Handle close button click
   * @param {Event} event - Click event
   */
  function handleCloseClick(event) {
    event.preventDefault();
    closeModal();
  }

  /**
   * Handle backdrop click (click outside modal content)
   * @param {Event} event - Click event
   */
  function handleBackdropClick(event) {
    if (!state.activeModal) return;

    const modalContent = state.activeModal.querySelector(SELECTORS.MODAL_CONTENT);
    
    if (modalContent && !modalContent.contains(event.target)) {
      closeModal();
    }
  }

  /**
   * Handle speaker card click
   * @param {Event} event - Click event
   */
  function handleSpeakerCardClick(event) {
    const card = event.currentTarget;
    const speakerId = card.dataset.speakerId;

    if (!speakerId) {
      log('warn', 'Speaker card missing data-speaker-id attribute');
      return;
    }

    // Find associated modal (assuming modal ID matches speaker ID pattern)
    const modalId = 'speaker-modal';
    openModal(modalId, speakerId);
  }

  // ============================================
  // Event Listeners Setup
  // ============================================

  /**
   * Attach all event listeners
   */
  function attachEventListeners() {
    // Modal triggers
    elements.triggers.forEach(trigger => {
      trigger.addEventListener('click', handleTriggerClick);
    });

    // Close buttons
    elements.closeButtons.forEach(button => {
      button.addEventListener('click', handleCloseClick);
    });

    // Backdrop clicks
    elements.backdrops.forEach(backdrop => {
      backdrop.addEventListener('click', handleBackdropClick);
    });

    // Speaker cards
    const speakerCards = document.querySelectorAll(SELECTORS.SPEAKER_CARD);
    speakerCards.forEach(card => {
      card.addEventListener('click', handleSpeakerCardClick);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      
      // Keyboard support for speaker cards
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleSpeakerCardClick(event);
        }
      });
    });

    log('info', 'Event listeners attached', {
      triggers: elements.triggers.length,
      closeButtons: elements.closeButtons.length,
      speakerCards: speakerCards.length,
    });
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Cache DOM element references
   */
  function cacheElements() {
    elements.modals = Array.from(document.querySelectorAll(SELECTORS.MODAL));
    elements.triggers = Array.from(document.querySelectorAll(SELECTORS.MODAL_TRIGGER));
    elements.closeButtons = Array.from(document.querySelectorAll(SELECTORS.MODAL_CLOSE));
    elements.backdrops = Array.from(document.querySelectorAll(SELECTORS.MODAL_BACKDROP));

    // Initialize modal attributes
    elements.modals.forEach(modal => {
      modal.setAttribute(ARIA.HIDDEN, 'true');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('tabindex', '-1');
    });

    log('info', 'DOM elements cached', {
      modals: elements.modals.length,
      triggers: elements.triggers.length,
      closeButtons: elements.closeButtons.length,
    });

    return elements.modals.length > 0 || elements.triggers.length > 0;
  }

  /**
   * Initialize modal functionality
   */
  function init() {
    try {
      log('info', 'Initializing modal module');

      // Cache DOM elements
      if (!cacheElements()) {
        log('warn', 'No modal elements found, module will wait for dynamic content');
      }

      // Attach event listeners
      attachEventListeners();

      log('info', 'Modal module initialized successfully');

    } catch (error) {
      log('error', 'Modal initialization failed', {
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

  // Expose public API for external use and testing
  if (typeof window !== 'undefined') {
    window.modalModule = {
      openModal,
      closeModal,
      getState: () => ({ ...state }),
      refresh: () => {
        cacheElements();
        attachEventListeners();
      },
    };
  }

})();