// Icon mặc định bị tắt, chỉ bật ở tab đang mở trang Báo cáo Công việc (daily_report).
// Chrome tự bỏ trạng thái riêng của tab khi tab chuyển sang trang khác.
chrome.action.disable();

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'page-state' || !sender.tab) return;
  if (message.active) chrome.action.enable(sender.tab.id);
  else chrome.action.disable(sender.tab.id);
});

chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { type: 'toggle-drawer' }).catch(() => {});
});

// Bản 1.3.0 từng lưu địa chỉ ZAC; nay không dùng nữa.
chrome.runtime.onInstalled.addListener(() => chrome.storage.local.remove('home'));
