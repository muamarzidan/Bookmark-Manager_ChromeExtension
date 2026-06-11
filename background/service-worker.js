// Listener ketika ikon extension di toolbar diklik
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({
    url: chrome.runtime.getURL('pages/manager.html')
  });
});
