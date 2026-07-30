/**
 * ============================================
 * TaskFlow - To-Do List Application
 * ============================================
 * A modern, drag-and-drop enabled task manager
 * with categories, due dates, and dark mode.
 *
 * @author Frontend Developer
 * @version 1.0.0
 */

// ============================================
// STATE MANAGEMENT
// ============================================

/** @type {Array<Object>} Array of task objects */
let tasks = [];

/** @type {string} Current active filter (category) */
let currentFilter = 'all';

/** @type {string} Current search query */
let searchQuery = '';

/** @type {string|null} ID of task currently being edited */
let editingTaskId = null;

/** @type {string|null} ID of task currently being dragged */
let draggedTaskId = null;

// LocalStorage keys
const STORAGE_KEYS = {
    TASKS: 'taskflow_tasks',
    THEME: 'taskflow_theme',
};

// ============================================
// DOM ELEMENTS
// ============================================
const elements = {
    taskForm: document.getElementById('taskForm'),
    taskInput: document.getElementById('taskInput'),
    categorySelect: document.getElementById('categorySelect'),
    dueDateInput: document.getElementById('dueDateInput'),
    searchInput: document.getElementById('searchInput'),
    filterButtons: document.querySelectorAll('.filter-btn'),
    pendingTasks: document.getElementById('pendingTasks'),
    completedTasks: document.getElementById('completedTasks'),
    emptyState: document.getElementById('emptyState'),
    themeToggle: document.getElementById('themeToggle'),
    editModal: document.getElementById('editModal'),
    editForm: document.getElementById('editForm'),
    editTitle: document.getElementById('editTitle'),
    editCategory: document.getElementById('editCategory'),
    editDueDate: document.getElementById('editDueDate'),
    cancelEdit: document.getElementById('cancelEdit'),
    totalCount: document.getElementById('totalCount'),
    pendingCount: document.getElementById('pendingCount'),
    completedCount: document.getElementById('completedCount'),
    overdueCount: document.getElementById('overdueCount'),
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Generate a unique ID for each task
 * @returns {string} Unique identifier
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

/**
 * Format date to a readable string
 * @param {string} dateStr - ISO date string
 * @returns {string} Formatted date
 */
function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const taskDate = new Date(dateStr);
    taskDate.setHours(0, 0, 0, 0);

    if (taskDate.getTime() === today.getTime()) return 'Today';
    if (taskDate.getTime() === tomorrow.getTime()) return 'Tomorrow';

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    });
}

/**
 * Check if a task is overdue
 * @param {Object} task - Task object
 * @returns {boolean} True if overdue
 */
function isOverdue(task) {
    if (!task.dueDate || task.completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(task.dueDate);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today;
}

/**
 * Check if a task is due today
 * @param {Object} task - Task object
 * @returns {boolean} True if due today
 */
function isDueToday(task) {
    if (!task.dueDate || task.completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(task.dueDate);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate.getTime() === today.getTime();
}

// ============================================
// LOCAL STORAGE FUNCTIONS
// ============================================

/**
 * Save tasks to localStorage
 */
function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch (error) {
        console.error('Failed to save tasks:', error);
    }
}

/**
 * Load tasks from localStorage
 */
function loadTasks() {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.TASKS);
        if (stored) {
            tasks = JSON.parse(stored);
        }
    } catch (error) {
        console.error('Failed to load tasks:', error);
        tasks = [];
    }
}

/**
 * Save theme preference
 * @param {string} theme - 'light' or 'dark'
 */
function saveTheme(theme) {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

/**
 * Load theme preference
 * @returns {string} 'light' or 'dark'
 */
function loadTheme() {
    return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
}

// ============================================
// SOUND EFFECTS (Web Audio API)
// ============================================

/**
 * Play a subtle completion sound using Web Audio API
 */
function playCompletionSound() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;

        const ctx = new AudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        oscillator.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
        oscillator.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5

        gainNode.gain.setValueAtTime(0.15, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + 0.3);
    } catch (error) {
        // Silently fail if audio is not supported
        console.warn('Audio not supported:', error);
    }
}

// ============================================
// RENDERING FUNCTIONS
// ============================================

/**
 * Create a task item HTML element
 * @param {Object} task - Task object
 * @returns {HTMLElement} Task DOM element
 */
function createTaskElement(task) {
    const taskEl = document.createElement('div');
    taskEl.className = 'task-item';
    taskEl.dataset.id = task.id;
    taskEl.draggable = true;

    // Add status classes
    if (task.completed) taskEl.classList.add('completed');
    if (isOverdue(task)) taskEl.classList.add('overdue');
    if (isDueToday(task)) taskEl.classList.add('due-today');

    const dueDateClass = isOverdue(task)
        ? 'overdue'
        : isDueToday(task)
        ? 'due-today'
        : '';

    const dueDateText = task.dueDate ? formatDate(task.dueDate) : '';

    taskEl.innerHTML = `
        <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-action="toggle">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        </div>
        <div class="task-content">
            <div class="task-title">${escapeHtml(task.title)}</div>
            <div class="task-meta">
                <span class="task-category">${getCategoryEmoji(task.category)} ${task.category}</span>
                ${dueDateText ? `<span class="task-due ${dueDateClass}">📅 ${dueDateText}</span>` : ''}
            </div>
        </div>
        <div class="task-actions">
            <button class="action-btn edit" data-action="edit" aria-label="Edit task">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
            </button>
            <button class="action-btn delete" data-action="delete" aria-label="Delete task">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                </svg>
            </button>
        </div>
    `;

    // Attach event listeners
    attachTaskEventListeners(taskEl, task.id);
    attachDragEventListeners(taskEl);

    return taskEl;
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} Escaped string
 */
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

/**
 * Get emoji for category
 * @param {string} category - Category name
 * @returns {string} Emoji
 */
function getCategoryEmoji(category) {
    const emojis = {
        Work: '💼',
        Personal: '🏠',
        Study: '📚',
        Health: '💪',
        Shopping: '🛒',
    };
    return emojis[category] || '📌';
}

/**
 * Attach event listeners to task element
 * @param {HTMLElement} taskEl - Task element
 * @param {string} taskId - Task ID
 */
function attachTaskEventListeners(taskEl, taskId) {
    taskEl.addEventListener('click', (e) => {
        const action = e.target.closest('[data-action]')?.dataset.action;
        if (!action) return;

        switch (action) {
            case 'toggle':
                toggleTask(taskId);
                break;
            case 'edit':
                openEditModal(taskId);
                break;
            case 'delete':
                deleteTask(taskId);
                break;
        }
    });
}

/**
 * Render all tasks to the DOM
 */
function renderTasks() {
    // Filter tasks based on current filter and search query
    let filteredTasks = tasks.filter((task) => {
        const matchesFilter = currentFilter === 'all' || task.category === currentFilter;
        const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    // Separate pending and completed
    const pendingTasks = filteredTasks.filter((t) => !t.completed);
    const completedTasks = filteredTasks.filter((t) => t.completed);

    // Clear existing tasks
    elements.pendingTasks.innerHTML = '';
    elements.completedTasks.innerHTML = '';

    // Render pending tasks
    pendingTasks.forEach((task) => {
        elements.pendingTasks.appendChild(createTaskElement(task));
    });

    // Render completed tasks
    completedTasks.forEach((task) => {
        elements.completedTasks.appendChild(createTaskElement(task));
    });

    // Update empty state
    if (filteredTasks.length === 0) {
        elements.emptyState.classList.remove('hidden');
    } else {
        elements.emptyState.classList.add('hidden');
    }

    // Update statistics
    updateStats();
}

/**
 * Update statistics counters
 */
function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter(isOverdue).length;

    elements.totalCount.textContent = total;
    elements.pendingCount.textContent = pending;
    elements.completedCount.textContent = completed;
    elements.overdueCount.textContent = overdue;
}

// ============================================
// TASK CRUD OPERATIONS
// ============================================

/**
 * Add a new task
 * @param {Object} taskData - Task data
 */
function addTask(taskData) {
    const newTask = {
        id: generateId(),
        title: taskData.title.trim(),
        category: taskData.category,
        dueDate: taskData.dueDate || null,
        completed: false,
        createdAt: new Date().toISOString(),
    };

    tasks.unshift(newTask);
    saveTasks();
    renderTasks();
}

/**
 * Toggle task completion status
 * @param {string} taskId - Task ID
 */
function toggleTask(taskId) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    task.completed = !task.completed;

    if (task.completed) {
        playCompletionSound();
    }

    saveTasks();
    renderTasks();
}

/**
 * Delete a task
 * @param {string} taskId - Task ID
 */
function deleteTask(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    tasks = tasks.filter((t) => t.id !== taskId);
    saveTasks();
    renderTasks();
}

/**
 * Open edit modal for a task
 * @param {string} taskId - Task ID
 */
function openEditModal(taskId) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    editingTaskId = taskId;
    elements.editTitle.value = task.title;
    elements.editCategory.value = task.category;
    elements.editDueDate.value = task.dueDate || '';
    elements.editModal.classList.remove('hidden');
    elements.editTitle.focus();
}

/**
 * Close edit modal
 */
function closeEditModal() {
    elements.editModal.classList.add('hidden');
    editingTaskId = null;
    elements.editForm.reset();
}

/**
 * Save edited task
 * @param {Object} taskData - Updated task data
 */
function saveEditedTask(taskData) {
    const task = tasks.find((t) => t.id === editingTaskId);
    if (!task) return;

    task.title = taskData.title.trim();
    task.category = taskData.category;
    task.dueDate = taskData.dueDate || null;

    saveTasks();
    renderTasks();
    closeEditModal();
}

// ============================================
// DRAG AND DROP FUNCTIONALITY
// ============================================

/**
 * Attach drag event listeners to a task element
 * @param {HTMLElement} taskEl - Task element
 */
function attachDragEventListeners(taskEl) {
    taskEl.addEventListener('dragstart', handleDragStart);
    taskEl.addEventListener('dragend', handleDragEnd);
}

/**
 * Handle drag start
 * @param {DragEvent} e - Drag event
 */
function handleDragStart(e) {
    draggedTaskId = e.currentTarget.dataset.id;
    e.currentTarget.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedTaskId);
}

/**
 * Handle drag end
 * @param {DragEvent} e - Drag event
 */
function handleDragEnd(e) {
    e.currentTarget.classList.remove('dragging');
    draggedTaskId = null;
    document.querySelectorAll('.drag-over').forEach((el) => {
        el.classList.remove('drag-over');
    });
}

/**
 * Setup drop zones (pending and completed columns)
 */
function setupDropZones() {
    const dropZones = [elements.pendingTasks, elements.completedTasks];

    dropZones.forEach((zone) => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            zone.classList.add('drag-over');

            const afterElement = getDragAfterElement(zone, e.clientY);
            const draggable = document.querySelector('.dragging');

            if (draggable) {
                if (afterElement == null) {
                    zone.appendChild(draggable);
                } else {
                    zone.insertBefore(draggable, afterElement);
                }
            }
        });

        zone.addEventListener('dragleave', (e) => {
            // Only remove class if leaving the zone entirely
            if (!zone.contains(e.relatedTarget)) {
                zone.classList.remove('drag-over');
            }
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');

            const taskId = e.dataTransfer.getData('text/plain');
            const task = tasks.find((t) => t.id === taskId);
            if (!task) return;

            // Determine if dropping into completed zone
            const isCompletedZone = zone === elements.completedTasks;
            task.completed = isCompletedZone;

            // Reorder tasks based on DOM order
            reorderTasksFromDOM();

            saveTasks();
            renderTasks();

            if (isCompletedZone && !task.completed) {
                playCompletionSound();
            }
        });
    });
}

/**
 * Get the element after which the dragged element should be inserted
 * @param {HTMLElement} container - Drop zone container
 * @param {number} y - Mouse Y position
 * @returns {HTMLElement|null} Element to insert before
 */
function getDragAfterElement(container, y) {
    const draggableElements = [
        ...container.querySelectorAll('.task-item:not(.dragging)'),
    ];

    return draggableElements.reduce(
        (closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        },
        { offset: Number.NEGATIVE_INFINITY }
    ).element;
}

/**
 * Reorder tasks array based on current DOM order
 */
function reorderTasksFromDOM() {
    const pendingOrder = [...elements.pendingTasks.querySelectorAll('.task-item')].map(
        (el) => el.dataset.id
    );
    const completedOrder = [...elements.completedTasks.querySelectorAll('.task-item')].map(
        (el) => el.dataset.id
    );

    const newOrder = [...pendingOrder, ...completedOrder];
    tasks.sort((a, b) => newOrder.indexOf(a.id) - newOrder.indexOf(b.id));
}

// ============================================
// THEME MANAGEMENT
// ============================================

/**
 * Initialize theme from localStorage
 */
function initTheme() {
    const theme = loadTheme();
    document.documentElement.setAttribute('data-theme', theme);
}

/**
 * Toggle between light and dark theme
 */
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    saveTheme(newTheme);
}

// ============================================
// NOTIFICATIONS
// ============================================

/**
 * Check for tasks due today and notify user
 */
function checkDueTasks() {
    const dueTodayTasks = tasks.filter((t) => isDueToday(t) && !t.completed);
    const overdueTasks = tasks.filter((t) => isOverdue(t));

    if (dueTodayTasks.length > 0) {
        setTimeout(() => {
            alert(
                `📅 You have ${dueTodayTasks.length} task${
                    dueTodayTasks.length > 1 ? 's' : ''
                } due today!`
            );
        }, 500);
    }

    if (overdueTasks.length > 0) {
        setTimeout(() => {
            alert(
                `⚠️ You have ${overdueTasks.length} overdue task${
                    overdueTasks.length > 1 ? 's' : ''
                }!`
            );
        }, 1000);
    }
}

// ============================================
// EVENT LISTENERS SETUP
// ============================================

/**
 * Initialize all event listeners
 */
function setupEventListeners() {
    // Add task form submission
    elements.taskForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const title = elements.taskInput.value.trim();
        if (!title) return;

        addTask({
            title: title,
            category: elements.categorySelect.value,
            dueDate: elements.dueDateInput.value,
        });

        elements.taskForm.reset();
        elements.taskInput.focus();
    });

    // Search functionality
    elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderTasks();
    });

    // Filter buttons
    elements.filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            elements.filterButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTasks();
        });
    });

    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Edit modal
    elements.editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveEditedTask({
            title: elements.editTitle.value,
            category: elements.editCategory.value,
            dueDate: elements.editDueDate.value,
        });
    });

    elements.cancelEdit.addEventListener('click', closeEditModal);

    elements.editModal.addEventListener('click', (e) => {
        if (e.target === elements.editModal) {
            closeEditModal();
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !elements.editModal.classList.contains('hidden')) {
            closeEditModal();
        }
    });
}

// ============================================
// INITIALIZATION
// ============================================

/**
 * Initialize the application
 */
function init() {
    initTheme();
    loadTasks();
    setupEventListeners();
    setupDropZones();
    renderTasks();
    checkDueTasks();

    console.log('✅ TaskFlow initialized successfully!');
}

// Start the application when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}