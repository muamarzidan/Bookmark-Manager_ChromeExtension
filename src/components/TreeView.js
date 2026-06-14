import BookmarkService from '../bookmarkService.js';
import { escapeHtml, showToast } from '../utils/helpers.js';


export default class TreeView {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.initEventListeners();
  }

  // Render tree view dari getTree()
  async render() {
    try {
      const tree = await BookmarkService.getTree();
      this.container.innerHTML = this.buildTreeHtml(tree[0]);
    } catch (error) {
      console.error('Gagal me-render TreeView:', error);
      this.container.innerHTML = `<p style="padding: 10px; color: var(--danger-color);">Error memuat folder</p>`;
    }
  }

  buildTreeHtml(rootNode) {
    const renderNode = (node, level = 0) => {
      // Hanya tampilkan folder (node yang tidak punya url)
      if (node.url) return '';

      // Node root '0' tidak dirender secara visual, langsung render anak-anaknya
      if (node.id === '0') {
        if (!node.children) return '';
        return node.children.map(child => renderNode(child, level)).join('');
      }

      const hasChildrenFolders = node.children && node.children.some(child => !child.url);
      const isExpanded = window.AppState.expandedFolders.has(node.id);
      const isSelected = window.AppState.currentFolderId === node.id;
      
      // Hitung jumlah direct children (folder + bookmark)
      const childCount = node.children ? node.children.length : 0;

      // Arrow expand/collapse
      let arrowHtml = '';
      if (hasChildrenFolders) {
        arrowHtml = `
          <span class="tree-arrow ${isExpanded ? 'expanded' : ''}" data-action="toggle-expand" data-id="${node.id}">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </span>
        `;
      } else {
        arrowHtml = `<span class="tree-arrow empty"></span>`;
      }

      // Ikon Folder Premium SVG
      const folderIconHtml = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
        </svg>
      `;

      const badgeHtml = childCount > 0 ? `<span class="tree-badge">${childCount}</span>` : '';
      
      let childrenHtml = '';
      if (hasChildrenFolders && isExpanded) {
        childrenHtml = `
          <div class="tree-node-children">
            ${node.children.map(child => renderNode(child, level + 1)).join('')}
          </div>
        `;
      }

      // Berikan kelas dan attribute untuk Drag & Drop dan seleksi
      return `
        <div class="tree-node-wrapper" data-node-id="${node.id}">
          <div class="tree-node-row ${isSelected ? 'selected' : ''}" 
               data-id="${node.id}" 
               style="padding-left: calc(8px + ${level * 16}px)"
               draggable="true">
            ${arrowHtml}
            <span class="tree-icon">${folderIconHtml}</span>
            <span class="tree-title-text" data-title-id="${node.id}">${escapeHtml(node.title || 'Tanpa Judul')}</span>
            ${badgeHtml}
          </div>
          ${childrenHtml}
        </div>
      `;
    };

    return renderNode(rootNode);
  }

  initEventListeners() {
    // Event delegation untuk klik di area Tree View
    this.container.addEventListener('click', (e) => {
      const row = e.target.closest('.tree-node-row');
      const arrow = e.target.closest('[data-action="toggle-expand"]');

      if (arrow) {
        // Klik pada panah expand/collapse
        e.stopPropagation();
        const id = arrow.getAttribute('data-id');
        this.toggleFolderExpand(id);
      } else if (row) {
        // Klik pada baris folder
        const id = row.getAttribute('data-id');
        this.selectFolder(id);
      }
    });

    // Double click untuk inline edit nama folder
    this.container.addEventListener('dblclick', (e) => {
      const titleEl = e.target.closest('.tree-title-text');
      if (titleEl) {
        e.stopPropagation();
        const row = titleEl.closest('.tree-node-row');
        const id = row.getAttribute('data-id');
        
        // Proteksi: jangan ijinkan edit root folders ("0", "1", "2" dll jika ada di PRD)
        if (id === '0' || id === '1' || id === '2' || id === '3') {
          showToast('Folder sistem tidak dapat diganti nama');
          return;
        }
        
        this.startInlineEdit(titleEl, id);
      }
    });

    // Dengarkan event update dari luar (misal setelah CRUD atau navigasi dari panel kanan)
    document.addEventListener('folderchange', () => {
      this.render();
    });
  }

  // Logika inline edit untuk TreeView
  startInlineEdit(titleEl, id) {
    if (titleEl.querySelector('input')) return; // Sedang mengedit

    const originalValue = titleEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit-input';
    input.value = originalValue;

    // Bersihkan isi titleEl dan masukkan input
    titleEl.innerHTML = '';
    titleEl.appendChild(input);
    input.focus();
    input.select();

    let finished = false;

    const finishEdit = async (save) => {
      if (finished) return;
      finished = true;

      const newValue = input.value.trim();

      if (save && newValue && newValue !== originalValue) {
        try {
          await BookmarkService.updateTitle(id, newValue);
          titleEl.textContent = newValue;
          showToast('Nama folder berhasil diperbarui');
          
          // Trigger update agar komponen lain (seperti panel kanan & breadcrumb) tahu perubahan ini
          document.dispatchEvent(new CustomEvent('folderchange'));
        } catch (error) {
          console.error('Gagal update folder title:', error);
          showToast('Gagal mengubah nama folder');
          titleEl.textContent = originalValue;
        }
      } else {
        titleEl.textContent = originalValue;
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

  toggleFolderExpand(id) {
    if (window.AppState.expandedFolders.has(id)) {
      window.AppState.expandedFolders.delete(id);
    } else {
      window.AppState.expandedFolders.add(id);
    }

    // Simpan status expanded ke local storage
    chrome.storage.local.set({ 
      expandedFolders: Array.from(window.AppState.expandedFolders) 
    });

    this.render();
  }

  selectFolder(id) {
    window.AppState.currentFolderId = id;
    
    // Simpan folder aktif terakhir
    chrome.storage.local.set({ lastFolderId: id });
    
    this.render();

    // Beritahu panel kanan untuk update
    document.dispatchEvent(new CustomEvent('folderselected', { detail: { folderId: id } }));
  }
}
