export default class Modal {
  /**
   * @param {string} title
   * @param {string} contentHtml
   * @param {Function} onConfirm
   * @param {Function} [onCancel]
   */
  static show(title, contentHtml, onConfirm, onCancel = null) {
    const modal = document.getElementById('global-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalContent = document.getElementById('modal-content');
    const modalClose = document.getElementById('modal-close');
    if (!modal || !modalTitle || !modalContent || !modalClose) return;

    modalTitle.textContent = title;
    modalContent.innerHTML = contentHtml;
    modal.style.display = 'flex';

    const hide = () => {
      modal.style.display = 'none';
      if (onCancel) onCancel();
      cleanup();
    };
    const cleanup = () => {
      modalClose.onclick = null;
      modal.onclick = null;
    };

    modalClose.onclick = hide;
    modal.onclick = (e) => {
      if (e.target === modal) hide();
    };

    const escListener = (e) => {
      if (e.key === 'Escape') {
        hide();
        document.removeEventListener('keydown', escListener);
      }
    };
    document.addEventListener('keydown', escListener);

    const cancelBtn = modalContent.querySelector('.btn-cancel');
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        document.removeEventListener('keydown', escListener);
        hide();
      };
    }

    const form = modalContent.querySelector('form');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const success = await onConfirm(form);
        if (success) {
          document.removeEventListener('keydown', escListener);
          modal.style.display = 'none';
          cleanup();
        }
      };
    }

    const confirmDeleteBtn = modalContent.querySelector('#btn-confirm-delete');
    if (confirmDeleteBtn) {
      confirmDeleteBtn.onclick = async () => {
        const success = await onConfirm();
        if (success) {
          document.removeEventListener('keydown', escListener);
          modal.style.display = 'none';
          cleanup();
        }
      };
    }
  }

  static hide() {
    const modal = document.getElementById('global-modal');
    if (modal) modal.style.display = 'none';
  }
}
