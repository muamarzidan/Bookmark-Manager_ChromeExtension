export default class Modal {
  /**
   * Menampilkan modal dengan konten tertentu
   * @param {string} title - Judul modal
   * @param {string} contentHtml - Markup HTML konten modal
   * @param {Function} onConfirm - Callback saat form disubmit atau tombol konfirmasi ditekan
   * @param {Function} [onCancel] - Callback saat modal ditutup atau dibatalkan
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

    // Close on X button
    modalClose.onclick = hide;

    // Close on clicking overlay (background)
    modal.onclick = (e) => {
      if (e.target === modal) hide();
    };

    // Keyboard ESC to close
    const escListener = (e) => {
      if (e.key === 'Escape') {
        hide();
        document.removeEventListener('keydown', escListener);
      }
    };
    document.addEventListener('keydown', escListener);

    // Binds cancel button
    const cancelBtn = modalContent.querySelector('.btn-cancel');
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        document.removeEventListener('keydown', escListener);
        hide();
      };
    }

    // Binds submit form (untuk form Add Bookmark)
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

    // Binds confirm delete button (untuk konfirmasi hapus)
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

  /**
   * Menyembunyikan modal secara manual
   */
  static hide() {
    const modal = document.getElementById('global-modal');
    if (modal) modal.style.display = 'none';
  }
}
