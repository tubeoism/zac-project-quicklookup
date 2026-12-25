(async function (root) {
  'use strict';
  const { core, api, filler, ui } = root.ZQL;

  // --- Dữ liệu trên máy (chrome.storage.local) ---
  const EMPTY = { projects: [], updatedAt: null, months: 6, shortlist: [], showAll: false, home: null };
  const KEYS = Object.keys(EMPTY);
  let state = { ...EMPTY };
  const listeners = new Set();

  const load = async () => {
    state = { ...EMPTY, ...(await chrome.storage.local.get(KEYS)) };
    listeners.forEach((fn) => fn());
  };
  const store = {
    get: () => state,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    setShortlist: (shortlist) => chrome.storage.local.set({ shortlist }),
    setShowAll: (showAll) => chrome.storage.local.set({ showAll }),
    toggle(id) {
      const { shortlist } = state;
      return store.setShortlist(shortlist.includes(id) ? shortlist.filter((x) => x !== id) : [...shortlist, id]);
    },
    clear: () => chrome.storage.local.remove(KEYS),
  };
  // Cập nhật cả khi thay đổi đến từ tab ZAC khác.
  chrome.storage.onChanged.addListener((_, area) => { if (area === 'local') load(); });

  // --- Đồng bộ: chỉ chạy khi người dùng bấm nút ---
  let controller = null;
  async function sync(months, onProgress) {
    controller = new AbortController();
    const { signal } = controller;
    let result;
    try {
      result = await api.sync({ months, signal, onProgress: (text) => { if (!signal.aborted) onProgress(text); } });
    } catch (error) {
      controller.abort(); // dừng các lệnh còn chạy để chúng không ghi đè thông báo lỗi
      throw error;
    }
    const { catalog, history, truncated } = result;
    // Chỉ ghi khi đã đọc xong toàn bộ, nên dừng hoặc lỗi không làm mất danh sách cũ.
    const first = !state.updatedAt;
    const projects = core.mergeProjects({ catalog, history, previous: state.projects, shortlist: state.shortlist });
    await chrome.storage.local.set({ projects, months, updatedAt: Date.now() });
    return { total: projects.length, added: projects.filter((p) => p.isNew).length, first, truncated };
  }

  await load();
  // Nhớ địa chỉ ZAC của người dùng để icon mở được từ trang khác.
  const home = `${location.origin}/${location.pathname.split('/')[1]}/b/daily_report/list`;
  if (state.home !== home) await chrome.storage.local.set({ home });
  const drawer = ui.createDrawer(store, { sync, stop: () => controller?.abort() });
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'toggle-drawer') drawer.toggle();
  });

  // --- Gắn short list vào form mỗi khi form mở ---
  let picker = null;
  function attach() {
    const form = document.querySelector('zac-daily-report-data-form form');
    if (picker && (!picker.host.isConnected || picker.form !== form)) {
      picker.destroy();
      picker = null;
    }
    if (form && !picker) {
      picker = ui.createPicker(store, {
        onPick: (project) => filler.fill(form, project),
        getYear: () => Number(filler.reportDate().slice(0, 4)),
        onManage: () => drawer.toggle(true),
      });
      picker.form = form;
      form.before(picker.host);
    }
  }
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; attach(); }, 50);
  }).observe(document.body, { childList: true, subtree: true });
  attach();
})(globalThis);
