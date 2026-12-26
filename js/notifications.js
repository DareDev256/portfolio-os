/**
 * Toast Notification System
 * Non-blocking notifications with queue, auto-dismiss, and cyberpunk styling.
 */
import { Sanitize } from './sanitize.js';

/** @type {{ type: string, message: string, duration: number, el: HTMLElement, dismissed: boolean, timerId: number|null }[]} */
const queue = [];
let container = null;
const MAX_VISIBLE = 4;

const TYPES = {
    success: { icon: '▶', label: 'Success' },
    error: { icon: '✖', label: 'Error' },
    warning: { icon: '⚠', label: 'Warning' },
    info: { icon: 'ℹ', label: 'Info' },
};

function ensureContainer() {
    if (container) return container;
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('role', 'status');
    document.body.appendChild(container);
    return container;
}

function dismissToast(entry) {
    if (entry.dismissed) return;
    entry.dismissed = true;
    if (entry.timerId) clearTimeout(entry.timerId);
    const idx = queue.indexOf(entry);
    if (idx !== -1) queue.splice(idx, 1);
    if (!entry.el || !entry.el.parentNode) return;
    entry.el.classList.add('toast-exit');
    entry.el.addEventListener('animationend', () => entry.el.remove(), { once: true });
}

function showToast(type, message, duration = 4000) {
    ensureContainer();
    const meta = TYPES[type] || TYPES.info;

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'alert');

    const iconSpan = document.createElement('span');
    iconSpan.className = 'toast-icon';
    iconSpan.textContent = meta.icon;

    const body = document.createElement('div');
    body.className = 'toast-body';

    const label = document.createElement('strong');
    label.className = 'toast-label';
    label.textContent = meta.label;

    const msg = document.createElement('span');
    msg.className = 'toast-message';
    msg.textContent = Sanitize.text(message);

    body.appendChild(label);
    body.appendChild(msg);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');

    const progress = document.createElement('div');
    progress.className = 'toast-progress';
    progress.style.animationDuration = `${duration}ms`;

    el.appendChild(iconSpan);
    el.appendChild(body);
    el.appendChild(closeBtn);
    el.appendChild(progress);

    const entry = { type, message, duration, el, dismissed: false, timerId: null };
    let remaining = duration;
    let timerStart = Date.now();

    // Evict oldest if at capacity — synchronous splice prevents infinite loop
    while (queue.length >= MAX_VISIBLE) {
        dismissToast(queue[0]);
    }

    queue.push(entry);
    container.appendChild(el);

    // Force reflow then trigger entrance animation
    void el.offsetHeight;
    el.classList.add('toast-enter');

    closeBtn.addEventListener('click', () => dismissToast(entry));

    const startTimer = (ms) => {
        remaining = ms;
        timerStart = Date.now();
        entry.timerId = setTimeout(() => dismissToast(entry), ms);
    };
    startTimer(duration);

    // Pause/resume timer on hover — track actual remaining time
    el.addEventListener('mouseenter', () => {
        if (entry.timerId) {
            clearTimeout(entry.timerId);
            entry.timerId = null;
            remaining -= (Date.now() - timerStart);
            if (remaining < 0) remaining = 0;
        }
        progress.style.animationPlayState = 'paused';
    });
    el.addEventListener('mouseleave', () => {
        progress.style.animationPlayState = 'running';
        if (remaining > 0) startTimer(remaining);
        else dismissToast(entry);
    });

    return entry;
}

// A hint about the desktop has done its job once a window is open, and it would lie on what that window says.
document.addEventListener('passion:window-open', () => {
    for (const entry of queue.filter(({ type }) => type === 'info')) dismissToast(entry);
});

export const Notify = {
    success: (msg, ms) => showToast('success', msg, ms),
    error: (msg, ms) => showToast('error', msg, ms),
    warning: (msg, ms) => showToast('warning', msg, ms),
    info: (msg, ms) => showToast('info', msg, ms),
};
