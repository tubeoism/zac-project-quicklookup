(async function (root) {
  'use strict';
  const { core, api, filler, ui } = root.ZQL;

  // --- Dữ liệu trên máy (chrome.storage.local) ---
  const EMPTY = { projects: [], updatedAt: null, months: 6, shortlist: [], showAll: false, collapsedYears: [], durations: core.DEFAULT_DURATIONS };
  const KEYS = Object.keys(EMPTY);
  let state = { ...EMPTY };
  const listeners = new Set();

  // Khi tiện ích được tải lại hay cập nhật, Chrome ngắt phần đang chạy trên trang đã mở từ trước:
  // không đọc ghi được dữ liệu nữa cho tới khi người dùng tải lại trang.
  let stale = false;
  function checkStale() {
    if (!stale && !chrome.runtime?.id) {
      stale = true;
      listeners.forEach((fn) => fn());
    }
    return stale;
  }
  const save = async (values) => { if (!checkStale()) await chrome.storage.local.set(values); };

  const load = async () => {
    state = { ...EMPTY, ...(await chrome.storage.local.get(KEYS)) };
    listeners.forEach((fn) => fn());
  };
  const store = {
    get: () => state,
    isStale: () => stale,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    setShortlist: (shortlist) => save({ shortlist }),
    setShowAll: (showAll) => save({ showAll }),
    setDurations: (durations) => save({ durations }),
    toggleYear(year) {
      const { collapsedYears: years } = state;
      return save({ collapsedYears: years.includes(year) ? years.filter((y) => y !== year) : [...years, year] });
    },
    toggle(id) {
      const { shortlist } = state;
      return store.setShortlist(shortlist.includes(id) ? shortlist.filter((x) => x !== id) : [...shortlist, id]);
    },
    clear: async () => { if (!checkStale()) await chrome.storage.local.remove(KEYS); },
  };
  // Cập nhật cả khi thay đổi đến từ tab ZAC khác.
  chrome.storage.onChanged.addListener((_, area) => { if (area === 'local') load(); });

  // --- Đồng bộ: chỉ chạy khi người dùng bấm nút ---
  let controller = null;
  async function sync(months, onProgress) {
    if (checkStale()) return null;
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
    await save({ projects, months, updatedAt: Date.now() });
    if (stale) return null;
    return { total: projects.length, added: projects.filter((p) => p.isNew).length, first, truncated };
  }

  await load();
  const isActive = () => core.isDailyReport(location.pathname);
  const drawer = ui.createDrawer(store, { sync, stop: () => controller?.abort() });
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'toggle-drawer' && isActive()) drawer.toggle();
  });

  // --- Gắn short list vào form mỗi khi form mở ---
  let picker = null;
  function attach() {
    const form = isActive() ? document.querySelector('zac-daily-report-data-form form') : null;
    if (picker && (!picker.host.isConnected || picker.form !== form)) {
      picker.destroy();
      picker = null;
    }
    if (form && !picker) {
      checkStale();
      // Khi sửa dòng đã ghi, form mở ra có sẵn giờ cũ. Đọc lại sau nửa giây vì ZAC có thể điền chậm.
      let editing = filler.current(form).minutes;
      let touched = false;
      setTimeout(() => { if (!touched) editing = filler.current(form).minutes; }, 500);
      form.addEventListener('input', () => { touched = true; }, { once: true });
      picker = ui.createPicker(store, {
        onPick: (project) => filler.fill(form, project),
        onSales: (kind) => filler.pickSales(form, kind, state.projects),
        onTime: (minutes) => { touched = true; return filler.setTime(form, minutes); },
        onRemaining: () => { touched = true; return filler.setRemaining(form, editing); },
        getCurrent: () => filler.current(form),
        onEditTimes: () => drawer.editTimes(),
        getYear: () => Number(filler.reportDate().slice(0, 4)),
        onManage: () => drawer.toggle(true),
      });
      picker.form = form;
      // Người dùng cũng có thể tự sửa trong form, nên theo dõi để đánh dấu đúng nút.
      const { mark, destroy } = picker;
      const watcher = new MutationObserver(mark);
      watcher.observe(form, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      form.addEventListener('input', mark);
      picker.destroy = () => { watcher.disconnect(); form.removeEventListener('input', mark); destroy(); };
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

  // ZAC có thể chuyển trang mà không tải lại, nên theo dõi địa chỉ để tắt khi rời daily_report.
  function updatePageState() {
    const active = isActive();
    if (!checkStale()) chrome.runtime.sendMessage({ type: 'page-state', active }).catch(() => {});
    if (!active) drawer.toggle(false);
    attach();
  }
  let lastActive = isActive();
  navigation.addEventListener('currententrychange', () => {
    if (isActive() === lastActive) return;
    lastActive = isActive();
    updatePageState();
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) updatePageState(); });
  // Người dùng thường tải lại tiện ích ở tab khác rồi quay về đây.
  document.addEventListener('visibilitychange', checkStale);
  window.addEventListener('focus', checkStale);
  updatePageState();
})(globalThis);
