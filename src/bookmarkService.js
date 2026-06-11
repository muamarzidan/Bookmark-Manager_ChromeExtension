// src/bookmarkService.js

const BookmarkService = {
  // Ambil seluruh tree bookmark
  getTree: async () => {
    return chrome.bookmarks.getTree();
  },

  // Ambil isi satu folder
  getChildren: async (folderId) => {
    return chrome.bookmarks.getChildren(folderId);
  },

  // Ambil satu node (folder atau bookmark)
  get: async (id) => {
    return chrome.bookmarks.get(id);
  },

  // Search bookmark berdasarkan query (teks atau url)
  search: async (query) => {
    return chrome.bookmarks.search(query);
  },

  // Buat folder baru
  createFolder: async (parentId, title) => {
    return chrome.bookmarks.create({ parentId, title });
  },

  // Buat bookmark baru
  createBookmark: async (parentId, title, url) => {
    return chrome.bookmarks.create({ parentId, title, url });
  },

  // Update nama folder atau bookmark
  updateTitle: async (id, title) => {
    return chrome.bookmarks.update(id, { title });
  },

  // Update URL bookmark
  updateUrl: async (id, url) => {
    return chrome.bookmarks.update(id, { url });
  },

  // Pindah item ke folder lain
  move: async (id, parentId, index) => {
    const params = { parentId };
    if (typeof index === 'number') {
      params.index = index;
    }
    return chrome.bookmarks.move(id, params);
  },

  // Hapus satu bookmark atau folder kosong
  remove: async (id) => {
    return chrome.bookmarks.remove(id);
  },

  // Hapus folder beserta isinya
  removeTree: async (id) => {
    return chrome.bookmarks.removeTree(id);
  },

  // Cek apakah node adalah folder (jika url undefined/null)
  isFolder: (node) => {
    return !node.url;
  }
};

export default BookmarkService;
