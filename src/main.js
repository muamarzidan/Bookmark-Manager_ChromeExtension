import BookmarkService from './bookmarkService.js';
import TreeView from './components/TreeView.js';
import BookmarkList from './components/BookmarkList.js';
import SearchBar from './components/SearchBar.js';
import ContextMenu from './components/ContextMenu.js';
import { initDragAndDrop } from './utils/dragDrop.js';

// State Aplikasi Global (Akan digunakan oleh komponen lain)
window.AppState = {
  currentFolderId: '1', // default ke Bookmarks Bar ('1')
  viewMode: 'list', // 'list' atau 'grid'
  searchQuery: '',
  expandedFolders: new Set(['1']), // Simpan ID folder yang di-expand
  clipboard: null, // Untuk fitur copy/paste (jika ada)
};

// Event DOMContentLoaded
document.addEventListener('DOMContentLoaded', async () => {
  console.log('BookmarkOS inisialisasi...');
  
  // Inisialisasi Tema
  initTheme();
  
  // Inisialisasi View Mode
  initViewMode();

  try {
    // Test API chrome.bookmarks
    if (typeof chrome !== 'undefined' && chrome.bookmarks) {
      const tree = await BookmarkService.getTree();
      console.log('Berhasil mengambil data bookmarks:', tree);
      
      // Ambil folder terakhir yang dibuka dari storage
      chrome.storage.local.get(['lastFolderId', 'expandedFolders', 'viewMode'], (result) => {
        if (result.lastFolderId) {
          window.AppState.currentFolderId = result.lastFolderId;
        }
        if (result.expandedFolders && Array.isArray(result.expandedFolders)) {
          window.AppState.expandedFolders = new Set(result.expandedFolders);
        }
        if (result.viewMode) {
          window.AppState.viewMode = result.viewMode;
          updateViewModeUI();
        }
        
        // Di Phase 2, di sini kita akan me-render komponen TreeView dan BookmarkList
        bootstrapApp();
      });
    } else {
      console.warn('API chrome.bookmarks tidak terdeteksi. Pastikan dijalankan sebagai Chrome Extension.');
      showMockAlert();
    }
  } catch (error) {
    console.error('Gagal memuat bookmarks:', error);
  }
});

// Fungsi untuk Inisialisasi & Pengaturan Tema (Light / Dark)
function initTheme() {
  const themeToggle = document.getElementById('theme-toggle');
  const sunIcon = themeToggle.querySelector('.sun-icon');
  const moonIcon = themeToggle.querySelector('.moon-icon');
  
  // Ambil tema tersimpan atau cek preferences OS
  chrome.storage.local.get(['theme'], (result) => {
    let theme = result.theme;
    
    if (!theme) {
      // Cek system preference OS
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      theme = prefersDark ? 'dark' : 'light';
    }
    
    applyTheme(theme);
  });
  
  themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    
    // Simpan ke storage
    chrome.storage.local.set({ theme: newTheme });
  });

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'block';
    } else {
      sunIcon.style.display = 'block';
      moonIcon.style.display = 'none';
    }
  }
}

// Fungsi untuk Inisialisasi View Mode (List / Grid)
function initViewMode() {
  const btnList = document.getElementById('view-mode-list');
  const btnGrid = document.getElementById('view-mode-grid');

  btnList.addEventListener('click', () => {
    setViewMode('list');
  });

  btnGrid.addEventListener('click', () => {
    setViewMode('grid');
  });
}

function setViewMode(mode) {
  window.AppState.viewMode = mode;
  chrome.storage.local.set({ viewMode: mode });
  updateViewModeUI();
  
  // Trigger re-render list jika komponen sudah terdefinisi
  const event = new CustomEvent('viewmodechange', { detail: mode });
  document.dispatchEvent(event);
}

function updateViewModeUI() {
  const btnList = document.getElementById('view-mode-list');
  const btnGrid = document.getElementById('view-mode-grid');
  
  if (window.AppState.viewMode === 'grid') {
    btnGrid.classList.add('active');
    btnList.classList.remove('active');
  } else {
    btnList.classList.add('active');
    btnGrid.classList.remove('active');
  }
}

// Bootstrap Komponen Utama (Akan diisi fungsionalitasnya di Phase 2)
function bootstrapApp() {
  // Inisialisasi TreeView
  const treeView = new TreeView('folder-tree-root');
  treeView.render();

  // Inisialisasi BookmarkList
  const bookmarkList = new BookmarkList('bookmark-list-container', 'breadcrumbs');
  bookmarkList.render();

  // Inisialisasi SearchBar
  const searchBar = new SearchBar('global-search', 'clear-search');

  // Inisialisasi ContextMenu kustom
  const contextMenu = new ContextMenu('context-menu');
  
  // Bind Context Menu ke sidebar (TreeView)
  const treeContainer = document.getElementById('folder-tree-root');
  if (treeContainer) {
    contextMenu.bindTo(treeContainer, '.tree-node-row', () => 'folder');
  }

  // Bind Context Menu ke panel kanan (BookmarkList)
  const listContainer = document.getElementById('bookmark-list-container');
  if (listContainer) {
    contextMenu.bindTo(listContainer, '.bookmark-item-row, .bookmark-item-card', (target) => {
      return target.getAttribute('data-type');
    });
  }
  
  // Inisialisasi Drag and Drop
  initDragAndDrop();
  
  // Daftarkan referensi komponen secara global agar bisa diakses jika dibutuhkan
  window.AppComponents = {
    treeView,
    bookmarkList,
    searchBar,
    contextMenu
  };

  // Tombol sidebar "+ New Folder" untuk membuat folder di folder aktif saat ini
  const btnSidebarNewFolder = document.getElementById('sidebar-new-folder');
  if (btnSidebarNewFolder) {
    btnSidebarNewFolder.addEventListener('click', () => {
      bookmarkList.createNewFolder();
    });
  }
}

// Notifikasi error jika dijalankan di luar konteks Chrome Extension
function showMockAlert() {
  const container = document.getElementById('bookmark-list-container');
  if (container) {
    container.innerHTML = `
      <div style="max-width: 500px; margin: 40px auto; padding: 24px; border: 1px solid var(--border-color); border-radius: var(--radius-lg); text-align: center; background-color: var(--bg-sidebar);">
        <h3 style="color: var(--danger-color); margin-bottom: 12px; font-size: 18px;">Menjalankan di Luar Ekstensi Chrome</h3>
        <p style="color: var(--text-muted); font-size: 14px; line-height: 1.6; margin-bottom: 16px;">
          Extension ini membutuhkan API <code>chrome.bookmarks</code> yang disediakan oleh browser Chrome. Silakan muat folder proyek ini via <b>chrome://extensions/</b> menggunakan tombol <b>Load unpacked</b>.
        </p>
        <div style="font-size: 12px; color: var(--text-muted); background: var(--bg-app); padding: 12px; border-radius: var(--radius-md); text-align: left;">
          <b>Langkah-langkah:</b>
          <ol style="margin-left: 18px; margin-top: 6px; line-height: 1.5;">
            <li>Buka tab baru dan ketik <code>chrome://extensions/</code></li>
            <li>Aktifkan <b>Developer mode</b> di pojok kanan atas</li>
            <li>Klik tombol <b>Load unpacked</b> di pojok kiri atas</li>
            <li>Pilih folder: <code>c:\\Coding\\MyProjects\\Folder-Manager-Chrome</code></li>
          </ol>
        </div>
      </div>
    `;
  }
}
