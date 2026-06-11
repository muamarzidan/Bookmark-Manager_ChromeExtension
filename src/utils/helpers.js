/**
 * Escape HTML characters to prevent XSS
 * @param {string} unsafe 
 * @returns {string}
 */
export function escapeHtml(unsafe) {
  if (typeof unsafe !== 'string') return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Validate standard HTTP/HTTPS URLs
 * @param {string} url 
 * @returns {boolean}
 */
export function isValidUrl(url) {
  try {
    const parsed = new URL(autoPrefixUrl(url));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

/**
 * Auto-prefixes URL with https:// if it doesn't contain a protocol
 * @param {string} url 
 * @returns {string}
 */
export function autoPrefixUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return 'https://' + trimmed;
}

/**
 * Tampilkan Toast Notification kustom dengan opsional tombol aksi (e.g. Undo)
 * @param {string} message - Pesan toast
 * @param {string} [actionText] - Teks tombol aksi
 * @param {Function} [actionCallback] - Callback tombol aksi
 * @param {number} [duration=5000] - Durasi tampil (ms)
 */
export function showToast(message, actionText = '', actionCallback = null, duration = 5000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  
  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-message';
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  let timerId = null;

  if (actionText && actionCallback) {
    const actionBtn = document.createElement('button');
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = actionText;
    actionBtn.addEventListener('click', () => {
      if (timerId) clearTimeout(timerId);
      actionCallback();
      toast.style.animation = 'slideOut 0.2s forwards';
      setTimeout(() => toast.remove(), 200);
    });
    toast.appendChild(actionBtn);
  }

  container.appendChild(toast);

  // Auto remove
  timerId = setTimeout(() => {
    toast.style.animation = 'slideOut 0.2s forwards';
    setTimeout(() => toast.remove(), 200);
  }, duration);
}
