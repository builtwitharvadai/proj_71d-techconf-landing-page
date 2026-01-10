/**
 * Schedule Module
 * Handles conference schedule functionality including tabbed interface,
 * multi-track display, session filtering, and responsive mobile views
 * 
 * @module schedule
 */

(function initSchedule() {
  'use strict';

  // ============================================
  // Configuration and Constants
  // ============================================

  const CONFIG = Object.freeze({
    ANIMATION_DURATION: 300,
    FILTER_DEBOUNCE_MS: 150,
    MOBILE_BREAKPOINT: 768,
    SCROLL_BEHAVIOR: 'smooth',
    STORAGE_KEY: 'techconf_schedule_preferences',
  });

  const SELECTORS = Object.freeze({
    SCHEDULE_SECTION: '#schedule',
    TAB_CONTAINER: '[data-schedule-tabs]',
    TAB_BUTTON: '[data-tab]',
    TAB_PANEL: '[data-tab-panel]',
    FILTER_CONTAINER: '[data-schedule-filters]',
    FILTER_TRACK: '[data-filter-track]',
    FILTER_TIME: '[data-filter-time]',
    FILTER_RESET: '[data-filter-reset]',
    SESSION_CARD: '[data-session]',
    SESSION_GRID: '[data-session-grid]',
    ACTIVE_FILTERS: '[data-active-filters]',
  });

  const CLASSES = Object.freeze({
    TAB_ACTIVE: 'tab-active',
    PANEL_ACTIVE: 'panel-active',
    PANEL_HIDDEN: 'panel-hidden',
    SESSION_HIDDEN: 'session-hidden',
    SESSION_VISIBLE: 'session-visible',
    FILTER_ACTIVE: 'filter-active',
    NO_RESULTS: 'no-results',
    LOADING: 'loading',
  });

  const ARIA = Object.freeze({
    SELECTED: 'aria-selected',
    HIDDEN: 'aria-hidden',
    EXPANDED: 'aria-expanded',
    CONTROLS: 'aria-controls',
    LABELLEDBY: 'aria-labelledby',
    LIVE: 'aria-live',
    ATOMIC: 'aria-atomic',
  });

  // ============================================
  // Schedule Data Structure
  // ============================================

  const SCHEDULE_DATA = Object.freeze({
    days: [
      {
        id: 'day-1',
        label: 'Day 1 - June 15',
        date: '2026-06-15',
        tracks: ['keynote', 'ai-ml', 'cloud', 'security'],
      },
      {
        id: 'day-2',
        label: 'Day 2 - June 16',
        date: '2026-06-16',
        tracks: ['frontend', 'backend', 'devops', 'mobile'],
      },
      {
        id: 'day-3',
        label: 'Day 3 - June 17',
        date: '2026-06-17',
        tracks: ['workshops', 'panels', 'networking', 'closing'],
      },
    ],
    sessions: [
      // Day 1 Sessions
      {
        id: 'session-1',
        day: 'day-1',
        title: 'Opening Keynote: The Future of Technology',
        speaker: 'Dr. Sarah Chen',
        track: 'keynote',
        time: '09:00 - 10:00',
        timeSlot: 'morning',
        room: 'Main Hall',
        description: 'Join us for an inspiring keynote on emerging technology trends and their impact on society.',
      },
      {
        id: 'session-2',
        day: 'day-1',
        title: 'Deep Learning in Production',
        speaker: 'Dr. Sarah Chen',
        track: 'ai-ml',
        time: '10:30 - 11:30',
        timeSlot: 'morning',
        room: 'Room A',
        description: 'Learn best practices for deploying and scaling deep learning models in production environments.',
      },
      {
        id: 'session-3',
        day: 'day-1',
        title: 'Cloud Architecture Patterns',
        speaker: 'Marcus Rodriguez',
        track: 'cloud',
        time: '10:30 - 11:30',
        timeSlot: 'morning',
        room: 'Room B',
        description: 'Explore modern cloud architecture patterns for building scalable and resilient applications.',
      },
      {
        id: 'session-4',
        day: 'day-1',
        title: 'Zero Trust Security',
        speaker: 'Dr. Emily Watson',
        track: 'security',
        time: '13:00 - 14:00',
        timeSlot: 'afternoon',
        room: 'Room C',
        description: 'Understanding and implementing zero trust security architecture in modern enterprises.',
      },
      {
        id: 'session-5',
        day: 'day-1',
        title: 'AI Ethics and Governance',
        speaker: 'Dr. Sarah Chen',
        track: 'ai-ml',
        time: '14:30 - 15:30',
        timeSlot: 'afternoon',
        room: 'Room A',
        description: 'Discussing ethical considerations and governance frameworks for AI development.',
      },
      // Day 2 Sessions
      {
        id: 'session-6',
        day: 'day-2',
        title: 'Modern Frontend Architecture',
        speaker: 'James Kim',
        track: 'frontend',
        time: '09:00 - 10:00',
        timeSlot: 'morning',
        room: 'Room A',
        description: 'Building scalable frontend applications with modern frameworks and design patterns.',
      },
      {
        id: 'session-7',
        day: 'day-2',
        title: 'Microservices at Scale',
        speaker: 'Marcus Rodriguez',
        track: 'backend',
        time: '09:00 - 10:00',
        timeSlot: 'morning',
        room: 'Room B',
        description: 'Lessons learned from building and operating microservices at enterprise scale.',
      },
      {
        id: 'session-8',
        day: 'day-2',
        title: 'Kubernetes Best Practices',
        speaker: 'Marcus Rodriguez',
        track: 'devops',
        time: '10:30 - 11:30',
        timeSlot: 'morning',
        room: 'Room C',
        description: 'Advanced Kubernetes patterns for production deployments and operations.',
      },
      {
        id: 'session-9',
        day: 'day-2',
        title: 'Performance Optimization',
        speaker: 'James Kim',
        track: 'frontend',
        time: '13:00 - 14:00',
        timeSlot: 'afternoon',
        room: 'Room A',
        description: 'Techniques and tools for optimizing web application performance.',
      },
      {
        id: 'session-10',
        day: 'day-2',
        title: 'Mobile Development Trends',
        speaker: 'James Kim',
        track: 'mobile',
        time: '14:30 - 15:30',
        timeSlot: 'afternoon',
        room: 'Room D',
        description: 'Exploring the latest trends and technologies in mobile application development.',
      },
      // Day 3 Sessions
      {
        id: 'session-11',
        day: 'day-3',
        title: 'Hands-on: Building AI Applications',
        speaker: 'Dr. Sarah Chen',
        track: 'workshops',
        time: '09:00 - 12:00',
        timeSlot: 'morning',
        room: 'Workshop Room 1',
        description: 'Interactive workshop on building practical AI applications from scratch.',
      },
      {
        id: 'session-12',
        day: 'day-3',
        title: 'Security Workshop',
        speaker: 'Dr. Emily Watson',
        track: 'workshops',
        time: '09:00 - 12:00',
        timeSlot: 'morning',
        room: 'Workshop Room 2',
        description: 'Hands-on security testing and vulnerability assessment workshop.',
      },
      {
        id: 'session-13',
        day: 'day-3',
        title: 'Panel: Future of Tech',
        speaker: 'All Speakers',
        track: 'panels',
        time: '13:00 - 14:30',
        timeSlot: 'afternoon',
        room: 'Main Hall',
        description: 'Panel discussion with all speakers on the future of technology and innovation.',
      },
      {
        id: 'session-14',
        day: 'day-3',
        title: 'Networking Session',
        speaker: 'Open',
        track: 'networking',
        time: '15:00 - 16:00',
        timeSlot: 'afternoon',
        room: 'Networking Lounge',
        description: 'Connect with fellow attendees, speakers, and industry professionals.',
      },
      {
        id: 'session-15',
        day: 'day-3',
        title: 'Closing Keynote',
        speaker: 'All Speakers',
        track: 'closing',
        time: '16:30 - 17:30',
        timeSlot: 'afternoon',
        room: 'Main Hall',
        description: 'Closing remarks and key takeaways from TechConf 2026.',
      },
    ],
    tracks: [
      { id: 'keynote', label: 'Keynote', color: '#6366f1' },
      { id: 'ai-ml', label: 'AI & ML', color: '#8b5cf6' },
      { id: 'cloud', label: 'Cloud', color: '#3b82f6' },
      { id: 'security', label: 'Security', color: '#ef4444' },
      { id: 'frontend', label: 'Frontend', color: '#10b981' },
      { id: 'backend', label: 'Backend', color: '#f59e0b' },
      { id: 'devops', label: 'DevOps', color: '#06b6d4' },
      { id: 'mobile', label: 'Mobile', color: '#ec4899' },
      { id: 'workshops', label: 'Workshops', color: '#14b8a6' },
      { id: 'panels', label: 'Panels', color: '#a855f7' },
      { id: 'networking', label: 'Networking', color: '#84cc16' },
      { id: 'closing', label: 'Closing', color: '#6366f1' },
    ],
    timeSlots: [
      { id: 'morning', label: 'Morning (9:00 - 12:00)' },
      { id: 'afternoon', label: 'Afternoon (13:00 - 18:00)' },
    ],
  });

  // ============================================
  // State Management
  // ============================================

  const state = {
    activeDay: 'day-1',
    activeFilters: {
      tracks: new Set(),
      timeSlots: new Set(),
    },
    isMobile: false,
    preferences: null,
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
      module: 'schedule',
      level,
      message,
      ...context,
    };

    if (level === 'error') {
      console.error('[Schedule]', message, logData);
    } else if (level === 'warn') {
      console.warn('[Schedule]', message, logData);
    } else {
      console.log('[Schedule]', message, logData);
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
   * Check if viewport is mobile
   * @returns {boolean} True if mobile
   */
  function isMobileViewport() {
    return window.innerWidth < CONFIG.MOBILE_BREAKPOINT;
  }

  /**
   * Sanitize HTML string
   * @param {string} str - String to sanitize
   * @returns {string} Sanitized string
   */
  function sanitizeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * Load user preferences from storage
   * @returns {Object|null} User preferences
   */
  function loadPreferences() {
    try {
      const stored = localStorage.getItem(CONFIG.STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      log('warn', 'Failed to load preferences', { error: error.message });
      return null;
    }
  }

  /**
   * Save user preferences to storage
   * @param {Object} preferences - Preferences to save
   */
  function savePreferences(preferences) {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(preferences));
      log('info', 'Preferences saved', { preferences });
    } catch (error) {
      log('warn', 'Failed to save preferences', { error: error.message });
    }
  }

  // ============================================
  // Schedule Rendering
  // ============================================

  /**
   * Create session card HTML
   * @param {Object} session - Session data
   * @returns {string} HTML string
   */
  function createSessionCard(session) {
    const track = SCHEDULE_DATA.tracks.find(t => t.id === session.track);
    const trackColor = track ? track.color : '#6b7280';
    const trackLabel = track ? track.label : session.track;

    return `
      <article 
        class="session-card ${CLASSES.SESSION_VISIBLE}" 
        data-session="${sanitizeHTML(session.id)}"
        data-track="${sanitizeHTML(session.track)}"
        data-time-slot="${sanitizeHTML(session.timeSlot)}"
        role="article"
        tabindex="0"
      >
        <div class="session-header">
          <span 
            class="session-track" 
            style="background-color: ${trackColor}"
            aria-label="Track: ${sanitizeHTML(trackLabel)}"
          >
            ${sanitizeHTML(trackLabel)}
          </span>
          <span class="session-time" aria-label="Time: ${sanitizeHTML(session.time)}">
            ${sanitizeHTML(session.time)}
          </span>
        </div>
        <h3 class="session-title">${sanitizeHTML(session.title)}</h3>
        <p class="session-speaker">
          <span class="speaker-icon" aria-hidden="true">👤</span>
          ${sanitizeHTML(session.speaker)}
        </p>
        <p class="session-room">
          <span class="room-icon" aria-hidden="true">📍</span>
          ${sanitizeHTML(session.room)}
        </p>
        <p class="session-description">${sanitizeHTML(session.description)}</p>
      </article>
    `;
  }

  /**
   * Render schedule for a specific day
   * @param {string} dayId - Day identifier
   */
  function renderSchedule(dayId) {
    const panel = document.querySelector(`[data-tab-panel="${dayId}"]`);
    if (!panel) {
      log('warn', 'Schedule panel not found', { dayId });
      return;
    }

    const grid = panel.querySelector(SELECTORS.SESSION_GRID);
    if (!grid) {
      log('warn', 'Session grid not found', { dayId });
      return;
    }

    const sessions = SCHEDULE_DATA.sessions.filter(s => s.day === dayId);
    
    if (sessions.length === 0) {
      grid.innerHTML = '<p class="no-sessions">No sessions scheduled for this day.</p>';
      return;
    }

    const sessionsHTML = sessions.map(createSessionCard).join('');
    grid.innerHTML = sessionsHTML;

    log('info', 'Schedule rendered', { dayId, sessionCount: sessions.length });
  }

  /**
   * Initialize schedule structure
   */
  function initializeScheduleStructure() {
    const scheduleSection = document.querySelector(SELECTORS.SCHEDULE_SECTION);
    if (!scheduleSection) {
      log('error', 'Schedule section not found');
      return false;
    }

    // Create tabs container
    const tabsHTML = `
      <div class="schedule-tabs" data-schedule-tabs role="tablist" aria-label="Conference days">
        ${SCHEDULE_DATA.days.map((day, index) => `
          <button
            class="schedule-tab ${index === 0 ? CLASSES.TAB_ACTIVE : ''}"
            data-tab="${day.id}"
            role="tab"
            aria-selected="${index === 0}"
            aria-controls="panel-${day.id}"
            id="tab-${day.id}"
            tabindex="${index === 0 ? '0' : '-1'}"
          >
            ${sanitizeHTML(day.label)}
          </button>
        `).join('')}
      </div>
    `;

    // Create filters
    const filtersHTML = `
      <div class="schedule-filters" data-schedule-filters>
        <div class="filter-group">
          <label for="filter-track" class="filter-label">Filter by Track:</label>
          <select id="filter-track" data-filter-track class="filter-select" aria-label="Filter sessions by track">
            <option value="">All Tracks</option>
            ${SCHEDULE_DATA.tracks.map(track => `
              <option value="${track.id}">${sanitizeHTML(track.label)}</option>
            `).join('')}
          </select>
        </div>
        <div class="filter-group">
          <label for="filter-time" class="filter-label">Filter by Time:</label>
          <select id="filter-time" data-filter-time class="filter-select" aria-label="Filter sessions by time slot">
            <option value="">All Times</option>
            ${SCHEDULE_DATA.timeSlots.map(slot => `
              <option value="${slot.id}">${sanitizeHTML(slot.label)}</option>
            `).join('')}
          </select>
        </div>
        <button 
          type="button" 
          data-filter-reset 
          class="filter-reset"
          aria-label="Reset all filters"
        >
          Reset Filters
        </button>
        <div 
          class="active-filters" 
          data-active-filters 
          aria-live="polite" 
          aria-atomic="true"
        ></div>
      </div>
    `;

    // Create panels
    const panelsHTML = SCHEDULE_DATA.days.map((day, index) => `
      <div
        class="schedule-panel ${index === 0 ? CLASSES.PANEL_ACTIVE : CLASSES.PANEL_HIDDEN}"
        data-tab-panel="${day.id}"
        role="tabpanel"
        aria-labelledby="tab-${day.id}"
        id="panel-${day.id}"
        aria-hidden="${index !== 0}"
      >
        <div class="session-grid" data-session-grid></div>
      </div>
    `).join('');

    const scheduleHTML = `
      <div class="container">
        <h2>Conference Schedule</h2>
        <p class="section-subtitle">Plan your conference experience</p>
        ${tabsHTML}
        ${filtersHTML}
        <div class="schedule-content">
          ${panelsHTML}
        </div>
      </div>
    `;

    scheduleSection.innerHTML = scheduleHTML;

    // Render initial schedule
    SCHEDULE_DATA.days.forEach(day => renderSchedule(day.id));

    log('info', 'Schedule structure initialized');
    return true;
  }

  // ============================================
  // Tab Management
  // ============================================

  /**
   * Switch to a specific tab
   * @param {string} dayId - Day identifier
   */
  function switchTab(dayId) {
    const tabs = document.querySelectorAll(SELECTORS.TAB_BUTTON);
    const panels = document.querySelectorAll(SELECTORS.TAB_PANEL);

    tabs.forEach(tab => {
      const isActive = tab.dataset.tab === dayId;
      tab.classList.toggle(CLASSES.TAB_ACTIVE, isActive);
      tab.setAttribute(ARIA.SELECTED, isActive);
      tab.setAttribute('tabindex', isActive ? '0' : '-1');
    });

    panels.forEach(panel => {
      const isActive = panel.dataset.tabPanel === dayId;
      panel.classList.toggle(CLASSES.PANEL_ACTIVE, isActive);
      panel.classList.toggle(CLASSES.PANEL_HIDDEN, !isActive);
      panel.setAttribute(ARIA.HIDDEN, !isActive);
    });

    state.activeDay = dayId;

    // Apply current filters to new tab
    applyFilters();

    // Save preference
    savePreferences({ activeDay: dayId });

    log('info', 'Tab switched', { dayId });
  }

  /**
   * Handle tab click
   * @param {Event} event - Click event
   */
  function handleTabClick(event) {
    const tab = event.currentTarget;
    const dayId = tab.dataset.tab;

    if (dayId && dayId !== state.activeDay) {
      switchTab(dayId);
    }
  }

  /**
   * Handle tab keyboard navigation
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleTabKeyboard(event) {
    const tabs = Array.from(document.querySelectorAll(SELECTORS.TAB_BUTTON));
    const currentIndex = tabs.findIndex(tab => tab === event.currentTarget);

    let nextIndex = currentIndex;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      nextIndex = currentIndex > 0 ? currentIndex - 1 : tabs.length - 1;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      nextIndex = currentIndex < tabs.length - 1 ? currentIndex + 1 : 0;
    } else if (event.key === 'Home') {
      event.preventDefault();
      nextIndex = 0;
    } else if (event.key === 'End') {
      event.preventDefault();
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    const nextTab = tabs[nextIndex];
    if (nextTab) {
      nextTab.focus();
      switchTab(nextTab.dataset.tab);
    }
  }

  // ============================================
  // Filtering System
  // ============================================

  /**
   * Apply active filters to sessions
   */
  function applyFilters() {
    const startTime = performance.now();
    const activePanel = document.querySelector(`[data-tab-panel="${state.activeDay}"]`);
    
    if (!activePanel) return;

    const sessions = activePanel.querySelectorAll(SELECTORS.SESSION_CARD);
    let visibleCount = 0;

    sessions.forEach(session => {
      const sessionTrack = session.dataset.track;
      const sessionTime = session.dataset.timeSlot;

      const trackMatch = state.activeFilters.tracks.size === 0 || 
                        state.activeFilters.tracks.has(sessionTrack);
      const timeMatch = state.activeFilters.timeSlots.size === 0 || 
                       state.activeFilters.timeSlots.has(sessionTime);

      const isVisible = trackMatch && timeMatch;

      session.classList.toggle(CLASSES.SESSION_VISIBLE, isVisible);
      session.classList.toggle(CLASSES.SESSION_HIDDEN, !isVisible);
      session.setAttribute(ARIA.HIDDEN, !isVisible);

      if (isVisible) visibleCount++;
    });

    // Update active filters display
    updateActiveFiltersDisplay();

    // Show no results message if needed
    const grid = activePanel.querySelector(SELECTORS.SESSION_GRID);
    if (grid) {
      const noResults = grid.querySelector('.no-results-message');
      if (visibleCount === 0 && !noResults) {
        const message = document.createElement('p');
        message.className = 'no-results-message';
        message.textContent = 'No sessions match the selected filters.';
        grid.appendChild(message);
      } else if (visibleCount > 0 && noResults) {
        noResults.remove();
      }
    }

    const duration = performance.now() - startTime;
    log('info', 'Filters applied', {
      visibleCount,
      totalCount: sessions.length,
      duration: `${duration.toFixed(2)}ms`,
      filters: {
        tracks: Array.from(state.activeFilters.tracks),
        timeSlots: Array.from(state.activeFilters.timeSlots),
      },
    });
  }

  /**
   * Update active filters display
   */
  function updateActiveFiltersDisplay() {
    const container = document.querySelector(SELECTORS.ACTIVE_FILTERS);
    if (!container) return;

    const activeFiltersArray = [];

    state.activeFilters.tracks.forEach(trackId => {
      const track = SCHEDULE_DATA.tracks.find(t => t.id === trackId);
      if (track) {
        activeFiltersArray.push({ type: 'track', id: trackId, label: track.label });
      }
    });

    state.activeFilters.timeSlots.forEach(slotId => {
      const slot = SCHEDULE_DATA.timeSlots.find(s => s.id === slotId);
      if (slot) {
        activeFiltersArray.push({ type: 'time', id: slotId, label: slot.label });
      }
    });

    if (activeFiltersArray.length === 0) {
      container.innerHTML = '';
      container.setAttribute(ARIA.HIDDEN, 'true');
      return;
    }

    const filtersHTML = activeFiltersArray.map(filter => `
      <span class="filter-tag" data-filter-type="${filter.type}" data-filter-id="${filter.id}">
        ${sanitizeHTML(filter.label)}
        <button 
          type="button" 
          class="filter-tag-remove" 
          aria-label="Remove ${sanitizeHTML(filter.label)} filter"
          data-remove-filter="${filter.type}:${filter.id}"
        >×</button>
      </span>
    `).join('');

    container.innerHTML = `<span class="filter-label">Active filters:</span>${filtersHTML}`;
    container.setAttribute(ARIA.HIDDEN, 'false');
  }

  /**
   * Handle track filter change
   * @param {Event} event - Change event
   */
  function handleTrackFilter(event) {
    const value = event.target.value;

    if (value) {
      state.activeFilters.tracks.add(value);
    } else {
      state.activeFilters.tracks.clear();
    }

    applyFilters();
  }

  /**
   * Handle time filter change
   * @param {Event} event - Change event
   */
  function handleTimeFilter(event) {
    const value = event.target.value;

    if (value) {
      state.activeFilters.timeSlots.add(value);
    } else {
      state.activeFilters.timeSlots.clear();
    }

    applyFilters();
  }

  /**
   * Reset all filters
   */
  function resetFilters() {
    state.activeFilters.tracks.clear();
    state.activeFilters.timeSlots.clear();

    const trackFilter = document.querySelector(SELECTORS.FILTER_TRACK);
    const timeFilter = document.querySelector(SELECTORS.FILTER_TIME);

    if (trackFilter) trackFilter.value = '';
    if (timeFilter) timeFilter.value = '';

    applyFilters();

    log('info', 'Filters reset');
  }

  /**
   * Remove individual filter
   * @param {string} filterKey - Filter key (type:id)
   */
  function removeFilter(filterKey) {
    const [type, id] = filterKey.split(':');

    if (type === 'track') {
      state.activeFilters.tracks.delete(id);
      const trackFilter = document.querySelector(SELECTORS.FILTER_TRACK);
      if (trackFilter && trackFilter.value === id) {
        trackFilter.value = '';
      }
    } else if (type === 'time') {
      state.activeFilters.timeSlots.delete(id);
      const timeFilter = document.querySelector(SELECTORS.FILTER_TIME);
      if (timeFilter && timeFilter.value === id) {
        timeFilter.value = '';
      }
    }

    applyFilters();
  }

  // ============================================
  // Session Interactions
  // ============================================

  /**
   * Handle session card click
   * @param {Event} event - Click event
   */
  function handleSessionClick(event) {
    const card = event.currentTarget;
    const sessionId = card.dataset.session;

    log('info', 'Session clicked', { sessionId });

    // Could integrate with modal system for detailed view
    // For now, just log the interaction
  }

  /**
   * Handle session keyboard interaction
   * @param {KeyboardEvent} event - Keyboard event
   */
  function handleSessionKeyboard(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSessionClick(event);
    }
  }

  // ============================================
  // Responsive Behavior
  // ============================================

  /**
   * Handle viewport resize
   */
  const handleResize = debounce(() => {
    const wasMobile = state.isMobile;
    state.isMobile = isMobileViewport();

    if (wasMobile !== state.isMobile) {
      log('info', 'Viewport changed', { isMobile: state.isMobile });
      // Could adjust layout or behavior for mobile
    }
  }, CONFIG.FILTER_DEBOUNCE_MS);

  // ============================================
  // Event Listeners Setup
  // ============================================

  /**
   * Attach all event listeners
   */
  function attachEventListeners() {
    // Tab navigation
    const tabs = document.querySelectorAll(SELECTORS.TAB_BUTTON);
    tabs.forEach(tab => {
      tab.addEventListener('click', handleTabClick);
      tab.addEventListener('keydown', handleTabKeyboard);
    });

    // Filters
    const trackFilter = document.querySelector(SELECTORS.FILTER_TRACK);
    const timeFilter = document.querySelector(SELECTORS.FILTER_TIME);
    const resetButton = document.querySelector(SELECTORS.FILTER_RESET);

    if (trackFilter) {
      trackFilter.addEventListener('change', handleTrackFilter);
    }

    if (timeFilter) {
      timeFilter.addEventListener('change', handleTimeFilter);
    }

    if (resetButton) {
      resetButton.addEventListener('click', resetFilters);
    }

    // Active filter removal
    const activeFiltersContainer = document.querySelector(SELECTORS.ACTIVE_FILTERS);
    if (activeFiltersContainer) {
      activeFiltersContainer.addEventListener('click', (event) => {
        const removeButton = event.target.closest('[data-remove-filter]');
        if (removeButton) {
          const filterKey = removeButton.dataset.removeFilter;
          removeFilter(filterKey);
        }
      });
    }

    // Session cards
    const sessions = document.querySelectorAll(SELECTORS.SESSION_CARD);
    sessions.forEach(session => {
      session.addEventListener('click', handleSessionClick);
      session.addEventListener('keydown', handleSessionKeyboard);
    });

    // Responsive behavior
    window.addEventListener('resize', handleResize);

    log('info', 'Event listeners attached', {
      tabs: tabs.length,
      sessions: sessions.length,
    });
  }

  // ============================================
  // Initialization
  // ============================================

  /**
   * Initialize schedule module
   */
  function init() {
    try {
      log('info', 'Initializing schedule module');

      // Check if schedule section exists
      const scheduleSection = document.querySelector(SELECTORS.SCHEDULE_SECTION);
      if (!scheduleSection) {
        log('warn', 'Schedule section not found, module will not initialize');
        return;
      }

      // Initialize viewport state
      state.isMobile = isMobileViewport();

      // Load user preferences
      state.preferences = loadPreferences();
      if (state.preferences?.activeDay) {
        state.activeDay = state.preferences.activeDay;
      }

      // Initialize schedule structure
      if (!initializeScheduleStructure()) {
        log('error', 'Failed to initialize schedule structure');
        return;
      }

      // Attach event listeners
      attachEventListeners();

      // Apply saved tab preference
      if (state.preferences?.activeDay && state.preferences.activeDay !== 'day-1') {
        switchTab(state.preferences.activeDay);
      }

      log('info', 'Schedule module initialized successfully', {
        activeDay: state.activeDay,
        isMobile: state.isMobile,
      });

    } catch (error) {
      log('error', 'Schedule initialization failed', {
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
    window.scheduleModule = {
      switchTab,
      applyFilters,
      resetFilters,
      getState: () => ({ ...state }),
      refresh: init,
    };
  }

})();