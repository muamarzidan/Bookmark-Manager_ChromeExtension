const BookmarkService = {
  getTree: async () => {
    return chrome.bookmarks.getTree();
  },

  getChildren: async (folderId) => {
    return chrome.bookmarks.getChildren(folderId);
  },

  get: async (id) => {
    return chrome.bookmarks.get(id);
  },

  search: async (query) => {
    return chrome.bookmarks.search(query);
  },

  createFolder: async (parentId, title) => {
    return chrome.bookmarks.create({ parentId, title });
  },

  createBookmark: async (parentId, title, url) => {
    return chrome.bookmarks.create({ parentId, title, url });
  },

  updateTitle: async (id, title) => {
    return chrome.bookmarks.update(id, { title });
  },

  updateUrl: async (id, url) => {
    return chrome.bookmarks.update(id, { url });
  },

  move: async (id, parentId, index) => {
    const params = { parentId };
    if (typeof index === 'number') {
      params.index = index;
    }
    return chrome.bookmarks.move(id, params);
  },

  remove: async (id) => {
    return chrome.bookmarks.remove(id);
  },

  removeTree: async (id) => {
    return chrome.bookmarks.removeTree(id);
  },

  isFolder: (node) => {
    return !node.url;
  }
};

export default BookmarkService;
