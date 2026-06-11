import BookmarkService from '../bookmarkService.js';
import { escapeHtml, showToast, isValidUrl, autoPrefixUrl } from '../utils/helpers.js';
import Modal from './Modal.js';

export default class BookmarkList {
  constructor(containerId, breadcrumbsId) {
    this.container = document.getElementById(containerId);
    this.breadcrumbsContainer = document.getElementById(breadcrumbsId);
    this.initEventListeners();
  }

  // Render isi folder aktif atau hasil pencarian
  async render() {
    const query = window.AppState.searchQuery;
    const folderId = window.AppState.currentFolderId;
    this.showLoading();

    try {
      let items = [];

      if (query) {
        // Mode Pencarian
        // 1. Breadcrumbs khusus pencarian
        if (this.breadcrumbsContainer) {
          this.breadcrumbsContainer.innerHTML = `
            <span class="breadcrumb-item" data-id="${folderId}">Kembali ke Folder</span>
            <span class="breadcrumb-separator">/</span>
            <span class="breadcrumb-item active">Hasil Pencarian: "${escapeHtml(query)}"</span>
          `;
        }

        // 2. Fetch hasil pencarian
        items = await BookmarkService.search(query);
      } else {
        // Mode Folder Biasa
        // 1. Render Breadcrumbs
        await this.renderBreadcrumbs(folderId);

        // 2. Fetch isi folder
        items = await BookmarkService.getChildren(folderId);
      }

      if (items.length === 0) {
        if (query) {
          this.renderEmptySearchState();
        } else {
          this.renderEmptyState();
        }
        return;
      }

      // 3. Render Items
      const viewMode = window.AppState.viewMode;
      const isGrid = viewMode === 'grid';
      
      let html = `<div class="${isGrid ? 'bookmark-grid-mode' : 'bookmark-list-mode'}">`;
      
      // Urutkan sub-folder dulu baru bookmark
      const subFolders = items.filter(item => BookmarkService.isFolder(item));
      const bookmarks = items.filter(item => !BookmarkService.isFolder(item));
      const sortedItems = [...subFolders, ...bookmarks];

      // Caching path folder agar kueri cepat
      const folderPaths = {};

      for (const item of sortedItems) {
        const isFolder = BookmarkService.isFolder(item);
        
        let iconHtml = '';
        let urlHtml = '';
        let itemClass = isGrid ? 'bookmark-item-card' : 'bookmark-item-row';
        
        // Tandai jika sedang diseleksi
        if (window.AppState.selectedItemId === item.id) {
          itemClass += ' selected-item';
        }

        if (isFolder) {
          iconHtml = `
            <svg width="${isGrid ? '32' : '18'}" height="${isGrid ? '32' : '18'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
          `;
          itemClass += ' folder-item';
        } else {
          // Bookmark favicon
          let domain = '';
          try {
            domain = new URL(item.url).hostname;
          } catch (_) {}
          
          const faviconUrl = domain 
            ? `https://www.google.com/s2/favicons?domain=${domain}&sz=32`
            : '';
          
          if (faviconUrl) {
            iconHtml = `<img class="bookmark-item-favicon" src="${faviconUrl}" onerror="this.src='../icons/icon16.png'; this.onerror=null;" alt="favicon">`;
          } else {
            iconHtml = `
              <svg width="${isGrid ? '32' : '18'}" height="${isGrid ? '32' : '18'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
            `;
          }
          itemClass += ' bookmark-item';
          
          if (!isGrid) {
            urlHtml = `<a class="bookmark-item-url" href="${escapeHtml(item.url)}" target="_blank" data-action="link">${escapeHtml(item.url)}</a>`;
          } else {
            urlHtml = `<span class="bookmark-item-url" title="${escapeHtml(item.url)}">${escapeHtml(domain || item.url)}</span>`;
          }
        }

        // Tampilkan path folder asal jika dalam mode pencarian
        let pathHtml = '';
        if (query && item.parentId) {
          let pathText = folderPaths[item.parentId];
          if (!pathText) {
            try {
              const trail = [];
              let currentId = item.parentId;
              while (currentId && currentId !== '0') {
                const [node] = await BookmarkService.get(currentId);
                trail.unshift(node.title || (node.id === '1' ? 'Bookmarks Bar' : 'Root'));
                currentId = node.parentId;
              }
              pathText = trail.join(' > ');
              folderPaths[item.parentId] = pathText;
            } catch (_) {
              pathText = 'Root';
            }
          }
          pathHtml = `<span class="bookmark-item-path" title="${escapeHtml(pathText)}">${escapeHtml(pathText)}</span>`;
        }

        html += `
          <div class="${itemClass}" data-id="${item.id}" data-type="${isFolder ? 'folder' : 'bookmark'}" draggable="true">
            <div class="bookmark-item-icon">
              ${iconHtml}
            </div>
            <div class="bookmark-item-info">
              <span class="bookmark-item-title" data-title-id="${item.id}" title="${escapeHtml(item.title)}">${escapeHtml(item.title || (isFolder ? 'Folder Tanpa Judul' : 'Bookmark Tanpa Judul'))}</span>
              ${urlHtml}
            </div>
            ${pathHtml}
          </div>
        `;
      }

      html += `</div>`;
      this.container.innerHTML = html;

    } catch (error) {
      console.error('Gagal me-render BookmarkList:', error);
      this.container.innerHTML = `<p style="padding: 20px; color: var(--danger-color);">Error memuat bookmark: ${error.message}</p>`;
    }
  }

  // Render Breadcrumbs navigasi
  async renderBreadcrumbs(folderId) {
    if (!this.breadcrumbsContainer) return;

    try {
      const trail = [];
      let currentId = folderId;
      
      while (currentId && currentId !== '0') {
        const [node] = await BookmarkService.get(currentId);
        trail.unshift(node);
        currentId = node.parentId;
      }

      let html = '';
      trail.forEach((node, index) => {
        const isActive = index === trail.length - 1;
        const displayName = node.title || (node.id === '1' ? 'Bookmarks Bar' : 'Root');
        
        if (isActive) {
          html += `<span class="breadcrumb-item active">${escapeHtml(displayName)}</span>`;
        } else {
          html += `
            <span class="breadcrumb-item" data-id="${node.id}">${escapeHtml(displayName)}</span>
            <span class="breadcrumb-separator">/</span>
          `;
        }
      });

      this.breadcrumbsContainer.innerHTML = html;
    } catch (error) {
      console.error('Gagal memuat breadcrumbs:', error);
      this.breadcrumbsContainer.innerHTML = `<span class="breadcrumb-item active">Error</span>`;
    }
  }

  showLoading() {
    const isGrid = window.AppState.viewMode === 'grid';
    if (isGrid) {
      this.container.innerHTML = `
        <div class="loading-placeholder-grid">
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
        </div>
      `;
    } else {
      this.container.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:8px;">
          <div class="skeleton" style="height: 40px; border-radius: var(--radius-md);"></div>
          <div class="skeleton" style="height: 40px; border-radius: var(--radius-md);"></div>
          <div class="skeleton" style="height: 40px; border-radius: var(--radius-md);"></div>
        </div>
      `;
    }
  }

  renderEmptyState() {
    this.container.innerHTML = `
      <div class="empty-state">
        <svg class="empty-state-icon" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
        </svg>
        <h4 class="empty-state-title">Folder Ini Kosong</h4>
        <p class="empty-state-desc">Belum ada sub-folder atau bookmark di sini. Tambahkan folder atau bookmark baru melalui toolbar di atas.</p>
      </div>
    `;
  }

  renderEmptySearchState() {
    this.container.innerHTML = `
      <div class="empty-state">
        <svg class="empty-state-icon" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <h4 class="empty-state-title">Tidak Ada Hasil Ditemukan</h4>
        <p class="empty-state-desc">Tidak ada folder atau bookmark yang cocok dengan kata kunci "${escapeHtml(window.AppState.searchQuery)}".</p>
      </div>
    `;
  }

  initEventListeners() {
    // 1. Klik pada Breadcrumbs
    if (this.breadcrumbsContainer) {
      this.breadcrumbsContainer.addEventListener('click', (e) => {
        const item = e.target.closest('.breadcrumb-item:not(.active)');
        if (item) {
          const id = item.getAttribute('data-id');
          this.navigateToFolder(id);
        }
      });
    }

    // 2. Klik pada item (list / grid)
    this.container.addEventListener('click', (e) => {
      // Klik pada URL untuk inline-edit
      const urlEl = e.target.closest('.bookmark-item-url');
      if (urlEl) {
        e.preventDefault();
        e.stopPropagation();
        const item = urlEl.closest('[data-id]');
        const id = item.getAttribute('data-id');
        this.startInlineEdit(urlEl, id, 'bookmark', 'url');
        return;
      }

      // Cegah navigasi jika mengklik link URL langsung
      if (e.target.closest('[data-action="link"]')) {
        return;
      }

      const item = e.target.closest('.bookmark-item-row, .bookmark-item-card');
      if (!item) {
        // Klik di area kosong container, hilangkan seleksi
        this.clearSelection();
        return;
      }

      const type = item.getAttribute('data-type');
      const id = item.getAttribute('data-id');

      if (type === 'bookmark') {
        // Klik satu kali pada bookmark: pilih / highlight
        e.stopPropagation();
        this.selectItem(item, id);
      } else if (type === 'folder') {
        // Klik satu kali pada folder: navigasi masuk folder
        this.navigateToFolder(id);
      }
    });

    // 3. Double click pada bookmark untuk membukanya atau edit judul
    this.container.addEventListener('dblclick', async (e) => {
      // Jika double-click dilakukan pada title, lakukan inline-edit title
      const titleEl = e.target.closest('.bookmark-item-title');
      if (titleEl) {
        e.stopPropagation();
        const item = titleEl.closest('[data-id]');
        const id = item.getAttribute('data-id');
        const type = item.getAttribute('data-type');
        
        // Proteksi root folders
        if (type === 'folder' && (id === '0' || id === '1' || id === '2' || id === '3')) {
          showToast('Folder sistem tidak dapat diganti nama');
          return;
        }
        
        this.startInlineEdit(titleEl, id, type, 'title');
        return;
      }

      const item = e.target.closest('.bookmark-item-row, .bookmark-item-card');
      if (!item) return;

      const type = item.getAttribute('data-type');
      const id = item.getAttribute('data-id');

      if (type === 'bookmark') {
        try {
          const [bookmark] = await BookmarkService.get(id);
          if (bookmark && bookmark.url) {
            chrome.tabs.create({ url: bookmark.url });
          }
        } catch (error) {
          console.error('Gagal membuka bookmark:', error);
        }
      }
    });

    // Dengarkan event folder terpilih dari Tree View kiri
    document.addEventListener('folderselected', (e) => {
      this.render();
    });

    // Dengarkan event perubahan mode tampilan (List / Grid)
    document.addEventListener('viewmodechange', () => {
      this.render();
    });

    // Dengarkan event update data bookmark dari luar
    document.addEventListener('folderchange', () => {
      this.render();
    });

    // Tombol "+ Folder Baru" di panel kanan toolbar
    const btnNewFolder = document.getElementById('btn-new-folder');
    if (btnNewFolder) {
      btnNewFolder.addEventListener('click', () => this.createNewFolder());
    }

    // Tombol "+ Tambah Bookmark" di panel kanan toolbar
    const btnAddBookmark = document.getElementById('btn-add-bookmark');
    if (btnAddBookmark) {
      btnAddBookmark.addEventListener('click', () => this.showAddBookmarkModal());
    }

    // Keyboard Shortcuts (Delete, F2, Enter) untuk item terpilih
    document.addEventListener('keydown', async (e) => {
      // Abaikan jika user sedang mengetik di input field apa saja
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }

      const selectedId = window.AppState.selectedItemId;
      if (!selectedId) return;

      if (e.key === 'Delete') {
        e.preventDefault();
        this.deleteItem(selectedId);
      } else if (e.key === 'F2') {
        e.preventDefault();
        const titleEl = this.container.querySelector(`[data-id="${selectedId}"] .bookmark-item-title`);
        if (titleEl) {
          const itemEl = titleEl.closest('[data-id]');
          const type = itemEl.getAttribute('data-type');
          
          if (type === 'folder' && (selectedId === '0' || selectedId === '1' || selectedId === '2' || selectedId === '3')) {
            showToast('Folder sistem tidak dapat diganti nama');
            return;
          }
          
          this.startInlineEdit(titleEl, selectedId, type, 'title');
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const itemEl = this.container.querySelector(`[data-id="${selectedId}"]`);
        if (itemEl) {
          const type = itemEl.getAttribute('data-type');
          if (type === 'bookmark') {
            try {
              const [bookmark] = await BookmarkService.get(selectedId);
              if (bookmark && bookmark.url) {
                chrome.tabs.create({ url: bookmark.url });
              }
            } catch (error) {
              console.error('Gagal membuka bookmark:', error);
            }
          } else if (type === 'folder') {
            this.navigateToFolder(selectedId);
          }
        }
      }
    });
  }

  navigateToFolder(id) {
    window.AppState.currentFolderId = id;
    chrome.storage.local.set({ lastFolderId: id });
    
    // Render diri sendiri
    this.render();
    
    // Trigger update di Tree View (untuk highlight item terpilih)
    document.dispatchEvent(new CustomEvent('folderchange'));
  }

  startInlineEdit(el, id, type, field = 'title') {
    if (el.querySelector('input')) return; // Sedang mengedit

    const originalValue = el.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit-input';
    input.value = originalValue;

    el.innerHTML = '';
    el.appendChild(input);
    input.focus();
    input.select();

    let finished = false;

    const finishEdit = async (save) => {
      if (finished) return;
      finished = true;

      const newValue = input.value.trim();

      if (save && newValue && newValue !== originalValue) {
        try {
          if (field === 'title') {
            await BookmarkService.updateTitle(id, newValue);
            el.textContent = newValue;
            showToast('Judul berhasil diperbarui');
          } else if (field === 'url') {
            if (!isValidUrl(newValue)) {
              showToast('Error: URL tidak valid');
              el.textContent = originalValue;
              return;
            }
            const prefixed = autoPrefixUrl(newValue);
            await BookmarkService.updateUrl(id, prefixed);
            el.textContent = prefixed;
            showToast('URL berhasil diperbarui');
          }
          
          // Trigger event agar folder/tree lain tahu
          document.dispatchEvent(new CustomEvent('folderchange'));
        } catch (error) {
          console.error(`Gagal update bookmark ${field}:`, error);
          showToast(`Gagal memperbarui ${field}`);
          el.textContent = originalValue;
        }
      } else {
        el.textContent = originalValue;
      }
    };

    // Keyboard & blur events
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        finishEdit(true);
      } else if (e.key === 'Escape') {
        finishEdit(false);
      }
    });

    input.addEventListener('blur', () => {
      finishEdit(true);
    });
  }

  async createNewFolder() {
    const parentId = window.AppState.currentFolderId;
    const tempTitle = 'Folder Baru';
    try {
      const newFolder = await BookmarkService.createFolder(parentId, tempTitle);
      
      // Expand folder induk di tree kiri agar nanti terlihat
      window.AppState.expandedFolders.add(parentId);
      chrome.storage.local.set({ expandedFolders: Array.from(window.AppState.expandedFolders) });

      // Rerender panel kanan
      await this.render();
      
      // Rerender tree kiri
      document.dispatchEvent(new CustomEvent('folderchange'));
      
      // Cari element folder baru di panel kanan
      const itemEl = this.container.querySelector(`[data-id="${newFolder.id}"]`);
      if (itemEl) {
        const titleEl = itemEl.querySelector('.bookmark-item-title');
        if (titleEl) {
          this.startInlineEditForNewFolder(titleEl, newFolder.id);
        }
      }
    } catch (error) {
      console.error('Gagal membuat folder baru:', error);
      showToast('Gagal membuat folder baru');
    }
  }

  startInlineEditForNewFolder(titleEl, id) {
    if (titleEl.querySelector('input')) return;

    const originalValue = titleEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit-input';
    input.value = originalValue;

    titleEl.innerHTML = '';
    titleEl.appendChild(input);
    input.focus();
    input.select();

    let finished = false;

    const finishEdit = async (save) => {
      if (finished) return;
      finished = true;

      const newValue = input.value.trim();

      if (save && newValue) {
        try {
          await BookmarkService.updateTitle(id, newValue);
          titleEl.textContent = newValue;
          showToast('Folder berhasil dibuat');
          document.dispatchEvent(new CustomEvent('folderchange'));
        } catch (error) {
          console.error(error);
          titleEl.textContent = originalValue;
          await BookmarkService.remove(id);
          document.dispatchEvent(new CustomEvent('folderchange'));
        }
      } else {
        // Hapus folder jika dibatalkan (Escape atau kosong)
        try {
          await BookmarkService.remove(id);
          showToast('Pembuatan folder dibatalkan');
          document.dispatchEvent(new CustomEvent('folderchange'));
        } catch (error) {
          console.error(error);
        }
      }
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        finishEdit(true);
      } else if (e.key === 'Escape') {
        finishEdit(false);
      }
    });

    input.addEventListener('blur', () => {
      if (input.value.trim()) {
        finishEdit(true);
      } else {
        finishEdit(false);
      }
    });
  }

  showAddBookmarkModal() {
    const parentId = window.AppState.currentFolderId;
    const formHtml = `
      <form id="add-bookmark-form">
        <div class="form-group">
          <label class="form-label" for="bm-title">NAMA BOOKMARK</label>
          <input type="text" id="bm-title" class="form-control" placeholder="Nama Bookmark..." required autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label" for="bm-url">URL BOOKMARK</label>
          <input type="text" id="bm-url" class="form-control" placeholder="example.com atau https://..." required autocomplete="off">
          <span class="form-error-msg" id="bm-url-error" style="color: var(--danger-color); font-size: 11px; margin-top: 4px; display: none;">URL tidak valid!</span>
        </div>
        <div class="form-buttons">
          <button type="button" class="btn btn-secondary btn-cancel">Batal</button>
          <button type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    `;

    Modal.show(
      'Tambah Bookmark Baru',
      formHtml,
      async (form) => {
        const title = form.querySelector('#bm-title').value.trim();
        let url = form.querySelector('#bm-url').value.trim();
        const urlError = form.querySelector('#bm-url-error');

        if (!isValidUrl(url)) {
          urlError.style.display = 'block';
          return false;
        }

        url = autoPrefixUrl(url);

        try {
          await BookmarkService.createBookmark(parentId, title, url);
          showToast('Bookmark berhasil ditambahkan');
          await this.render();
          document.dispatchEvent(new CustomEvent('folderchange'));
          return true; // close modal
        } catch (error) {
          console.error('Gagal membuat bookmark:', error);
          showToast('Gagal menambahkan bookmark');
          return false;
        }
      }
    );
  }

  async deleteItem(id) {
    try {
      const [subTree] = await chrome.bookmarks.getSubTree(id);
      const parentId = subTree.parentId;
      const index = subTree.index;
      const isFolder = !subTree.url;
      const itemName = subTree.title;

      let totalItems = 0;
      if (isFolder) {
        const countChildren = (node) => {
          if (node.children) {
            totalItems += node.children.length;
            node.children.forEach(countChildren);
          }
        };
        countChildren(subTree);
      }

      let warningHtml = '';
      if (isFolder && totalItems > 0) {
        warningHtml = `
          <div style="background-color: var(--danger-bg); border-left: 4px solid var(--danger-color); padding: 12px; border-radius: var(--radius-sm); margin-bottom: 16px; color: var(--danger-color); font-size: 13px; text-align: left;">
            <strong>Peringatan:</strong> Folder ini berisi <strong>${totalItems} item</strong> di dalamnya yang juga akan ikut dihapus.
          </div>
        `;
      }

      const dialogHtml = `
        <div class="delete-confirm-dialog">
          <p style="margin-bottom: 20px; font-size: 14px; line-height: 1.5; color: var(--text-main); text-align: left;">
            Apakah Anda yakin ingin menghapus ${isFolder ? 'folder' : 'bookmark'} <strong>${escapeHtml(itemName || 'Tanpa Judul')}</strong>?
          </p>
          ${warningHtml}
          <div class="form-buttons">
            <button type="button" class="btn btn-secondary btn-cancel">Batal</button>
            <button type="button" id="btn-confirm-delete" class="btn" style="background-color: var(--danger-color); color: white;">Hapus</button>
          </div>
        </div>
      `;

      Modal.show(
        `Hapus ${isFolder ? 'Folder' : 'Bookmark'}`,
        dialogHtml,
        async () => {
          if (isFolder) {
            await BookmarkService.removeTree(id);
          } else {
            await BookmarkService.remove(id);
          }

          showToast(`${isFolder ? 'Folder' : 'Bookmark'} berhasil dihapus`, 'Undo', async () => {
            try {
              await this.restoreNode(subTree, parentId, index);
              showToast('Item berhasil dipulihkan');
              document.dispatchEvent(new CustomEvent('folderchange'));
            } catch (restoreError) {
              console.error('Gagal memulihkan bookmark:', restoreError);
              showToast('Gagal memulihkan item');
            }
          });

          document.dispatchEvent(new CustomEvent('folderchange'));
          return true; // close modal
        }
      );

    } catch (error) {
      console.error('Gagal menghapus item:', error);
      showToast('Gagal menghapus item');
    }
  }

  async restoreNode(node, parentId, index) {
    if (node.url) {
      return chrome.bookmarks.create({
        parentId: parentId,
        index: index,
        title: node.title,
        url: node.url
      });
    } else {
      const folder = await chrome.bookmarks.create({
        parentId: parentId,
        index: index,
        title: node.title
      });
      if (node.children && node.children.length > 0) {
        for (let i = 0; i < node.children.length; i++) {
          await this.restoreNode(node.children[i], folder.id, i);
        }
      }
      return folder;
    }
  }

  selectItem(itemEl, id) {
    this.clearSelection();
    itemEl.classList.add('selected-item');
    window.AppState.selectedItemId = id;
  }

  clearSelection() {
    this.container.querySelectorAll('.selected-item').forEach(el => {
      el.classList.remove('selected-item');
    });
    window.AppState.selectedItemId = null;
  }
}
