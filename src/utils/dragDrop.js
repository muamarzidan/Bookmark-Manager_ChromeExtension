import BookmarkService from '../bookmarkService.js';
import { showToast } from './helpers.js';

export function initDragAndDrop() {
  // Simpan element target saat ini untuk dibersihkan kelas visualnya
  let currentDropTarget = null;

  // 1. Drag Start
  document.addEventListener('dragstart', (e) => {
    const item = e.target.closest('.tree-node-row, .bookmark-item-row, .bookmark-item-card');
    if (!item) return;

    const id = item.getAttribute('data-id');
    const type = item.getAttribute('data-type') || 'folder';
    
    // Jangan ijinkan drag folder sistem
    if (type === 'folder' && (id === '0' || id === '1' || id === '2' || id === '3')) {
      e.preventDefault();
      return;
    }

    window.AppState.draggedItem = { id, type, element: item };
    item.classList.add('drag-item-dragging');
    e.dataTransfer.effectAllowed = 'move';
  });

  // 2. Drag End
  document.addEventListener('dragend', (e) => {
    const item = e.target.closest('.tree-node-row, .bookmark-item-row, .bookmark-item-card');
    if (item) {
      item.classList.remove('drag-item-dragging');
    }
    
    if (currentDropTarget) {
      cleanupDropFeedback(currentDropTarget);
      currentDropTarget = null;
    }
    
    window.AppState.draggedItem = null;
  });

  // 3. Drag Over
  document.addEventListener('dragover', (e) => {
    if (!window.AppState.draggedItem) return;

    // e.target bisa apa saja, kita cari baris folder atau item
    const targetNode = e.target.closest('.tree-node-row, .bookmark-item-row, .bookmark-item-card');
    
    if (!targetNode) {
      if (currentDropTarget) {
        cleanupDropFeedback(currentDropTarget);
        currentDropTarget = null;
      }
      return;
    }

    const targetId = targetNode.getAttribute('data-id');
    const targetType = targetNode.getAttribute('data-type') || 'folder';
    const draggedId = window.AppState.draggedItem.id;

    // Jangan ijinkan drop pada diri sendiri
    if (targetId === draggedId) return;

    e.preventDefault(); // Izinkan drop

    // Bersihkan feedback di target sebelumnya jika berganti target
    if (currentDropTarget && currentDropTarget !== targetNode) {
      cleanupDropFeedback(currentDropTarget);
    }
    currentDropTarget = targetNode;

    // Logika Feedback:
    // A. Drop ke folder di sidebar atau folder di list -> Pindahkan MASUK ke folder tersebut
    if (targetType === 'folder') {
      targetNode.classList.add('drag-over-folder');
    } 
    // B. Drop ke bookmark (atau reorder) -> Tampilkan garis indikator reorder (top/bottom)
    else {
      const rect = targetNode.getBoundingClientRect();
      const relativeY = e.clientY - rect.top;
      const isTop = relativeY < rect.height / 2;

      if (isTop) {
        targetNode.classList.add('reorder-indicator-top');
        targetNode.classList.remove('reorder-indicator-bottom');
      } else {
        targetNode.classList.add('reorder-indicator-bottom');
        targetNode.classList.remove('reorder-indicator-top');
      }
    }
  });

  // 4. Drag Leave
  document.addEventListener('dragleave', (e) => {
    const targetNode = e.target.closest('.tree-node-row, .bookmark-item-row, .bookmark-item-card');
    if (targetNode) {
      cleanupDropFeedback(targetNode);
      if (currentDropTarget === targetNode) {
        currentDropTarget = null;
      }
    }
  });

  // 5. Drop
  document.addEventListener('drop', async (e) => {
    if (!window.AppState.draggedItem) return;
    
    e.preventDefault();

    const targetNode = e.target.closest('.tree-node-row, .bookmark-item-row, .bookmark-item-card');
    if (!targetNode) return;

    const targetId = targetNode.getAttribute('data-id');
    const targetType = targetNode.getAttribute('data-type') || 'folder';
    const draggedId = window.AppState.draggedItem.id;

    if (targetId === draggedId) return;

    try {
      // Kasus A: Drop ke folder -> Pindahkan ITEM ke dalam folder tersebut
      if (targetNode.classList.contains('drag-over-folder')) {
        // Jangan ijinkan memindahkan folder ke dalam anak-anaknya sendiri (mencegah loop sirkular)
        if (window.AppState.draggedItem.type === 'folder') {
          const isDescendant = await checkIsDescendant(draggedId, targetId);
          if (isDescendant) {
            showToast('Error: Tidak bisa memindahkan folder ke dalam dirinya sendiri');
            return;
          }
        }

        await BookmarkService.move(draggedId, targetId);
        showToast('Item berhasil dipindahkan');
      } 
      
      // Kasus B: Reorder (Drop sebelum/sesudah item)
      else if (targetNode.classList.contains('reorder-indicator-top') || targetNode.classList.contains('reorder-indicator-bottom')) {
        const isTop = targetNode.classList.contains('reorder-indicator-top');
        
        // Dapatkan detail dari target drop untuk mencari parentId dan posisinya (index)
        const [targetDetail] = await BookmarkService.get(targetId);
        const parentId = targetDetail.parentId;
        let newIndex = targetDetail.index;

        if (!isTop) {
          newIndex = newIndex + 1;
        }

        await BookmarkService.move(draggedId, parentId, newIndex);
        showToast('Posisi item berhasil diatur');
      }

      // Bersihkan feedback
      cleanupDropFeedback(targetNode);
      currentDropTarget = null;

      // Trigger re-render untuk sidebar & content panel
      document.dispatchEvent(new CustomEvent('folderchange'));

    } catch (error) {
      console.error('Gagal melakukan drag & drop:', error);
      showToast('Gagal memindahkan item');
    }
  });

  // Fungsi utilitas untuk membersihkan feedback visual dragover
  function cleanupDropFeedback(element) {
    element.classList.remove('drag-over-folder');
    element.classList.remove('reorder-indicator-top');
    element.classList.remove('reorder-indicator-bottom');
  }

  // Cek jika parentId merupakan turunan dari folderId secara rekursif
  async function checkIsDescendant(folderId, childFolderId) {
    let currentId = childFolderId;
    while (currentId && currentId !== '0') {
      if (currentId === folderId) return true;
      try {
        const [node] = await BookmarkService.get(currentId);
        currentId = node.parentId;
      } catch (err) {
        break;
      }
    }
    return false;
  }
}
