export default class SearchBar {
  constructor(inputId, clearBtnId) {
    this.input = document.getElementById(inputId);
    this.clearBtn = document.getElementById(clearBtnId);
    this.debounceTimer = null;
    this.initEventListeners();
  }

  initEventListeners() {
    if (!this.input) return;
    this.input.addEventListener('input', () => {
      const value = this.input.value.trim();
      this.toggleClearButton(value.length > 0);

      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      
      this.debounceTimer = setTimeout(() => {
        this.performSearch(value);
      }, 500);
    });

    if (this.clearBtn) {
      this.clearBtn.addEventListener('click', () => {
        this.clearSearch();
      });
    }

    // Keyboard shortcuts (Escape to clear, Ctrl+F to focus)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.activeElement === this.input) {
        this.clearSearch();
        this.input.blur();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        this.input.focus();
        this.input.select();
      }
    });
  }

  toggleClearButton(show) {
    if (this.clearBtn) {
      this.clearBtn.style.display = show ? 'flex' : 'none';
    }
  }

  clearSearch() {
    if (this.input) {
      this.input.value = '';
      this.toggleClearButton(false);
      this.performSearch('');
    }
  }

  performSearch(query) {
    window.AppState.searchQuery = query;
    
    // Trigger update di BookmarkList & TreeView jika diperlukan
    // Jika query kosong, kembalikan render ke folder aktif asal
    if (window.AppComponents && window.AppComponents.bookmarkList) {
      window.AppComponents.bookmarkList.render();
    }
  }
}
