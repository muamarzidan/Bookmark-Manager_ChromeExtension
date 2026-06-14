import BookmarkService from '../bookmarkService.js';
import { showToast } from '../utils/helpers.js';


export default class ContextMenu {
  constructor(menuId) {
    this.menu = document.getElementById(menuId);
    this.activeNodeId = null;
    this.activeNodeType = null;
    this.initGlobalListeners();
  }

  // Registrasikan event listener klik kanan pada area tree view dan panel kanan
  bindTo(container, selector, typeExtractor) {
    container.addEventListener('contextmenu', (e) => {
      const target = e.target.closest(selector);
      
      e.preventDefault();
      e.stopPropagation();

      if (target) {
        const id = target.getAttribute('data-id');
        const type = typeExtractor(target);
        
        this.activeNodeId = id;
        this.activeNodeType = type;

        this.show(e.pageX, e.pageY, type);
      } else {
        // Klik kanan pada area kosong
        this.activeNodeId = window.AppState.currentFolderId;
        this.activeNodeType = 'empty';
        this.show(e.pageX, e.pageY, 'empty');
      }
    });
  }

  show(x, y, type) {
    this.menu.innerHTML = this.buildMenuHtml(type);
    
    // Sesuaikan posisi agar tidak keluar dari window
    this.menu.style.display = 'block';
    
    const menuWidth = this.menu.offsetWidth;
    const menuHeight = this.menu.offsetHeight;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    let left = x;
    let top = y;

    if (x + menuWidth > windowWidth) {
      left = windowWidth - menuWidth - 8;
    }
    if (y + menuHeight > windowHeight) {
      top = windowHeight - menuHeight - 8;
    }

    this.menu.style.left = `${left}px`;
    this.menu.style.top = `${top}px`;
  }

  hide() {
    this.menu.style.display = 'none';
  }

  initGlobalListeners() {
    // Sembunyikan menu saat klik di mana saja
    document.addEventListener('click', (e) => {
      if (!this.menu.contains(e.target)) {
        this.hide();
      }
    });

    // Sembunyikan menu saat scroll
    document.addEventListener('scroll', () => this.hide(), true);

    // Event listener untuk klik item menu kustom
    this.menu.addEventListener('click', (e) => {
      const item = e.target.closest('.context-menu-item');
      if (!item) return;

      const action = item.getAttribute('data-action');
      this.executeAction(action);
      this.hide();
    });
  }

  buildMenuHtml(type) {
    let html = '';

    if (type === 'bookmark') {
      html = `
        <div class="context-menu-item" data-action="open-tab">
          <span>Buka di Tab Baru</span>
        </div>
        <div class="context-menu-item" data-action="edit-title">
          <span>Edit Nama</span>
        </div>
        <div class="context-menu-item" data-action="edit-url">
          <span>Edit URL</span>
        </div>
        <div class="context-menu-item" data-action="copy-url">
          <span>Salin URL</span>
        </div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item danger" data-action="delete">
          <span>Hapus</span>
        </div>
      `;
    } else if (type === 'folder') {
      const isSystemFolder = this.activeNodeId === '1' || this.activeNodeId === '2' || this.activeNodeId === '3';
      
      html = `
        <div class="context-menu-item" data-action="open-all">
          <span>Buka Semua di Tab Baru</span>
        </div>
        ${!isSystemFolder ? `
        <div class="context-menu-item" data-action="edit-title">
          <span>Edit Nama</span>
        </div>` : ''}
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" data-action="new-bookmark">
          <span>Tambah Bookmark Di Sini</span>
        </div>
        <div class="context-menu-item" data-action="new-folder">
          <span>Buat Subfolder Di Sini</span>
        </div>
        ${!isSystemFolder ? `
        <div class="context-menu-separator"></div>
        <div class="context-menu-item danger" data-action="delete">
          <span>Hapus Folder</span>
        </div>` : ''}
      `;
    } else if (type === 'empty') {
      html = `
        <div class="context-menu-item" data-action="new-bookmark">
          <span>Tambah Bookmark Baru</span>
        </div>
        <div class="context-menu-item" data-action="new-folder">
          <span>Buat Folder Baru</span>
        </div>
      `;
    }

    return html;
  }

  async executeAction(action) {
    const id = this.activeNodeId;
    const listComponent = window.AppComponents.bookmarkList;

    try {
      if (action === 'open-tab') {
        const [node] = await BookmarkService.get(id);
        if (node.url) chrome.tabs.create({ url: node.url });
      } 
      
      else if (action === 'edit-title') {
        // Trigger inline edit title di panel kanan
        const titleEl = document.querySelector(`[data-id="${id}"] .bookmark-item-title, [data-id="${id}"] .tree-title-text`);
        if (titleEl) {
          if (titleEl.classList.contains('tree-title-text')) {
            window.AppComponents.treeView.startInlineEdit(titleEl, id);
          } else {
            listComponent.startInlineEdit(titleEl, id, this.activeNodeType, 'title');
          }
        }
      } 
      
      else if (action === 'edit-url') {
        const urlEl = document.querySelector(`[data-id="${id}"] .bookmark-item-url`);
        if (urlEl) {
          listComponent.startInlineEdit(urlEl, id, 'bookmark', 'url');
        }
      } 
      
      else if (action === 'copy-url') {
        const [node] = await BookmarkService.get(id);
        if (node.url) {
          await navigator.clipboard.writeText(node.url);
          showToast('URL berhasil disalin ke clipboard');
        }
      } 
      
      else if (action === 'delete') {
        await listComponent.deleteItem(id);
      } 
      
      else if (action === 'open-all') {
        const items = await BookmarkService.getChildren(id);
        const bookmarks = items.filter(item => !BookmarkService.isFolder(item));
        if (bookmarks.length === 0) {
          showToast('Tidak ada bookmark di folder ini');
          return;
        }
        bookmarks.forEach(bm => {
          chrome.tabs.create({ url: bm.url, active: false });
        });
        showToast(`Membuka ${bookmarks.length} tab...`);
      } 
      
      else if (action === 'new-bookmark') {
        // Set folder aktif ke target klik kanan lalu buka modal
        window.AppState.currentFolderId = id;
        listComponent.showAddBookmarkModal();
      } 
      
      else if (action === 'new-folder') {
        window.AppState.currentFolderId = id;
        listComponent.createNewFolder();
      }

    } catch (error) {
      console.error(`Gagal mengeksekusi aksi context menu (${action}):`, error);
      showToast('Gagal menjalankan aksi');
    }
  }
}
