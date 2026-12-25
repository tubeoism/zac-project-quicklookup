// Trên trang ZAC: mở ngăn quản lý. Ở trang khác (không có content script): mở lại địa chỉ ZAC
// đã dùng gần nhất, hoặc trang hướng dẫn nếu chưa dùng lần nào.
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'toggle-drawer' });
  } catch {
    const { home } = await chrome.storage.local.get('home');
    await chrome.tabs.create({ url: home || 'help.html' });
  }
});
