// Giao diện trong Shadow DOM. Mọi nội dung lấy từ ZAC đều gán bằng textContent.
(function (root) {
  'use strict';
  const { core } = root.ZQL;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: "Segoe UI", system-ui, sans-serif; }
    [hidden] { display: none !important; }
    button, input, select { font-size: 13px; color: inherit; }
    button { cursor: pointer; border: 1px solid #b9c4cc; background: #fff; border-radius: 4px; padding: 6px 10px; }
    button:hover:not(:disabled) { background: #eef4f6; }
    button:disabled { opacity: .55; cursor: default; }
    button.primary { background: #0b6474; border-color: #0b6474; color: #fff; font-weight: 600; }
    button.primary:hover:not(:disabled) { background: #084e5b; }
    button.link { border: 0; background: none; padding: 2px 4px; color: #0b6474; text-decoration: underline; }
    :focus-visible { outline: 2px solid #0b6474; outline-offset: 1px; }
    input[type=search], select { border: 1px solid #b9c4cc; border-radius: 4px; padding: 7px 9px; background: #fff; }
    .drawer { position: fixed; inset: 0 0 0 auto; width: min(460px, 100vw); z-index: 2147483000; background: #fff;
      color: #1d2a30; border-left: 1px solid #b9c4cc; box-shadow: -6px 0 24px rgba(20,40,50,.18);
      display: flex; flex-direction: column; font-size: 13px; line-height: 1.4; }
    header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; }
    h2 { margin: 0; font-size: 17px; }
    .close { border: 0; font-size: 20px; line-height: 1; padding: 4px 8px; }
    .panel { padding: 0 16px 12px; display: grid; gap: 10px; border-bottom: 1px solid #dbe2e6; }
    .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .switch { display: flex; gap: 8px; align-items: center; cursor: pointer; }
    .switch input { width: 16px; height: 16px; margin: 0; accent-color: #0b6474; }
    .row input[type=search] { flex: 1; min-width: 0; }
    .muted { color: #56666f; }
    .status { min-height: 18px; }
    .error { color: #a3261b; }
    .tabs { display: flex; gap: 4px; flex-wrap: wrap; }
    .tabs button[aria-pressed=true] { background: #dcecef; border-color: #0b6474; font-weight: 600; }
    .list { flex: 1; overflow: auto; margin: 0; padding: 0; list-style: none; }
    .list li { display: flex; gap: 10px; padding: 9px 16px; border-bottom: 1px solid #edf1f3; align-items: flex-start; }
    .star { border: 0; background: none; font-size: 19px; line-height: 1; padding: 1px 4px; color: #7b8b94; }
    .star[aria-pressed=true] { color: #c77700; }
    .info { min-width: 0; flex: 1; overflow-wrap: anywhere; }
    .code { font-variant-numeric: tabular-nums; font-weight: 600; margin-right: 6px; }
    .tags { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 3px; font-size: 12px; }
    .tag { border-radius: 3px; padding: 1px 6px; background: #edf1f3; color: #44535b; }
    .tag.logged { background: #dff1e4; color: #1c5a31; }
    .tag.new { background: #dcecef; color: #084e5b; }
    .tag.gone { background: #fbe9d3; color: #7a4600; }
    .empty { padding: 28px 16px; text-align: center; color: #56666f; }
    footer { padding: 8px 16px; border-top: 1px solid #dbe2e6; display: flex; justify-content: space-between; align-items: center; }
    .picker { margin: 0 0 8px; padding: 10px; background: #f1f6f7; border: 1px solid #cfdde1; border-radius: 4px;
      color: #1d2a30; font-size: 13px; line-height: 1.4; }
    .picker .chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 8px; max-height: 168px; overflow: auto; }
    .chips button { text-align: left; }
    .chips button span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
    .picker .note:not(:empty) { margin-top: 6px; }
    .chips .muted { grid-column: 1 / -1; }
    .picker .status:not(:empty) { margin-top: 6px; }
    .picker .status:empty { min-height: 0; }
  `;

  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else if (key in el && key !== 'list') el[key] = value;
      else el.setAttribute(key, value);
    }
    el.append(...children.filter((c) => c != null));
    return el;
  }

  function shadowHost(name) {
    const host = document.createElement('div');
    host.dataset.zql = name;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.append(h('style', { textContent: CSS }));
    // Không để phím gõ trong plugin kích hoạt phím tắt của ZAC (Esc đóng form, Ctrl+Enter gửi form).
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());
    return { host, shadow };
  }

  const formatDate = (iso) => iso.split('-').reverse().join('/');

  function createDrawer(store, actions) {
    const { host, shadow } = shadowHost('drawer');
    let filter = 'all';
    let busy = false;

    const updated = h('div', { className: 'muted' });
    const status = h('div', { className: 'status', role: 'status' });
    const months = h('select', { ariaLabel: 'Khoảng thời gian xét giờ công' },
      ...[3, 6, 12].map((m) => h('option', { value: String(m), textContent: `${m} tháng gần nhất` })));
    const syncButton = h('button', { className: 'primary', type: 'button', textContent: 'Cập nhật danh sách', onclick: runSync });
    const stopButton = h('button', { type: 'button', textContent: 'Dừng', hidden: true, onclick: () => actions.stop() });
    const search = h('input', { type: 'search', placeholder: 'Tìm mã JOB, tên dự án, khách hàng', ariaLabel: 'Tìm dự án', oninput: render });
    const tabs = h('div', { className: 'tabs' });
    const addLogged = h('button', { type: 'button', className: 'link', textContent: 'Thêm tất cả dự án đã ghi giờ', onclick: () => {
      const ids = view('logged').map((p) => p.id);
      store.setShortlist([...new Set([...store.get().shortlist, ...ids])]);
    } });
    const showAll = h('input', { type: 'checkbox', onchange: () => store.setShowAll(showAll.checked) });
    const list = h('ul', { className: 'list' });
    const count = h('span', { className: 'muted' });
    const clearButton = h('button', { type: 'button', className: 'link', textContent: 'Xóa dữ liệu trên máy', onclick: async () => {
      if (confirm('Xóa danh mục, nhãn và short list đang lưu trên máy này?')) {
        await store.clear();
        setStatus('Đã xóa dữ liệu trên máy.');
      }
    } });

    shadow.append(h('section', { className: 'drawer', role: 'dialog', ariaLabel: 'Danh sách dự án' },
      h('header', {}, h('h2', { textContent: 'Danh sách dự án' }),
        h('button', { type: 'button', className: 'close', ariaLabel: 'Đóng', textContent: '×', onclick: () => toggle(false) })),
      h('div', { className: 'panel' },
        h('label', { className: 'switch' }, showAll, 'Hiện tất cả dự án, không chỉ Time Entry'),
        h('div', { className: 'row' }, syncButton, stopButton, months),
        updated, status,
        h('div', { className: 'row' }, search),
        tabs,
        h('div', { className: 'row' }, addLogged)),
      list,
      h('footer', {}, count, clearButton)));
    shadow.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });

    function setStatus(text, isError = false) {
      status.textContent = text;
      status.classList.toggle('error', isError);
    }

    async function runSync() {
      busy = true;
      render();
      try {
        const result = await actions.sync(Number(months.value), setStatus);
        const added = result.first ? '' : ` ${result.added} dự án mới.`;
        const missing = result.truncated ? ' Danh mục có thể còn thiếu do giới hạn của ZAC.' : '';
        setStatus(`Đã cập nhật ${result.total} dự án.${added}${missing}`);
      } catch (error) {
        if (error.name === 'AbortError') setStatus('Đã dừng. Danh sách cũ được giữ nguyên.');
        else setStatus(`${error.message} Danh sách cũ được giữ nguyên.`, true);
      } finally {
        busy = false;
        render();
      }
    }

    function renderItem(p, starred) {
      const on = starred.has(p.id);
      return h('li', {},
        h('button', { type: 'button', className: 'star', textContent: on ? '★' : '☆', ariaPressed: String(on),
          ariaLabel: `${on ? 'Bỏ' : 'Thêm'} ${p.code} ${on ? 'khỏi' : 'vào'} short list`,
          onclick: () => store.toggle(p.id) }),
        h('div', { className: 'info' },
          h('div', {}, h('span', { className: 'code', textContent: p.code }), p.name),
          p.client ? h('div', { className: 'muted', textContent: p.client }) : null,
          h('div', { className: 'tags' },
            p.lastDate
              ? h('span', { className: 'tag logged', textContent: `Đã ghi giờ: ${core.formatMinutes(p.minutes)}, gần nhất ${formatDate(p.lastDate)}` })
              : h('span', { className: 'tag', textContent: 'Chưa ghi giờ' }),
            p.isNew ? h('span', { className: 'tag new', textContent: 'Mới' }) : null,
            p.inCatalog ? null : h('span', { className: 'tag gone', textContent: 'Ngoài danh mục' }))));
    }

    /** Dự án theo nút "Hiện tất cả"; short list luôn hiện đủ. */
    function view(name, query = '') {
      const { projects, shortlist, showAll: all } = store.get();
      return core.filterProjects(projects, { query, filter: name, shortlist, timeEntryOnly: !all });
    }

    function render() {
      const { projects, shortlist, updatedAt, months: syncedMonths } = store.get();
      const starred = new Set(shortlist);
      syncButton.disabled = months.disabled = clearButton.disabled = busy;
      stopButton.hidden = !busy;
      updated.textContent = updatedAt
        ? `Cập nhật lúc ${new Date(updatedAt).toLocaleString('vi-VN')}. Nhãn giờ công là của bạn, trong ${syncedMonths} tháng.`
        : 'Chưa có dữ liệu. Bấm “Cập nhật danh sách” để đọc từ ZAC.';
      showAll.checked = store.get().showAll;
      const labels = { all: 'Tất cả', logged: 'Đã ghi giờ', unlogged: 'Chưa ghi giờ', short: 'Short list' };
      tabs.replaceChildren(...Object.entries(labels).map(([key, label]) =>
        h('button', { type: 'button', textContent: `${label} (${view(key).length})`, ariaPressed: String(filter === key),
          onclick: () => { filter = key; render(); } })));
      addLogged.hidden = !view('logged').some((p) => !starred.has(p.id));
      const shown = view(filter, search.value);
      const scroll = list.scrollTop;
      list.replaceChildren(...(shown.length
        ? shown.map((p) => renderItem(p, starred))
        : [h('div', { className: 'empty', textContent: projects.length ? 'Không có dự án phù hợp.' : 'Danh sách trống.' })]));
      list.scrollTop = scroll;
      const hidden = projects.length - view('all').length;
      count.textContent = `Hiện ${shown.length} dự án${hidden ? `, ẩn ${hidden} dự án không phải Time Entry` : ''}`;
    }

    function toggle(open = !host.isConnected) {
      if (!open) return host.remove();
      months.value = String(store.get().months);
      document.body.append(host);
      render();
      search.focus();
    }

    store.subscribe(() => { if (host.isConnected) render(); });
    return { toggle };
  }

  function createPicker(store, { onPick, onManage, getYear }) {
    const { host, shadow } = shadowHost('picker');
    let busy = false;
    const search = h('input', { type: 'search', placeholder: 'Lọc short list, Enter để chọn dòng đầu', ariaLabel: 'Lọc short list',
      oninput: render,
      onkeydown: (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const first = shown()[0];
        if (first) pick(first);
      } });
    const chips = h('div', { className: 'chips' });
    const yearNote = h('div', { className: 'muted note' });
    const status = h('div', { className: 'status', role: 'status' });
    shadow.append(h('div', { className: 'picker' },
      h('div', { className: 'row' }, search,
        h('button', { type: 'button', className: 'link', textContent: 'Sửa short list', onclick: onManage })),
      chips, yearNote, status));

    const shown = () => {
      const { projects, shortlist } = store.get();
      return core.filterProjects(projects, { query: search.value, filter: 'short', shortlist, year: getYear() });
    };

    async function pick(project) {
      if (busy) return;
      busy = true;
      status.classList.remove('error');
      status.textContent = 'Đang điền dự án…';
      render();
      try {
        const { complete } = await onPick(project);
        status.textContent = complete ? '' : 'Đã điền dự án. Hãy chọn Hạng mục Doanh thu.';
      } catch (error) {
        status.classList.add('error');
        status.textContent = error.message;
      } finally {
        busy = false;
        render();
      }
    }

    function render() {
      const items = shown();
      const labels = core.shortLabels(items);
      const { projects, shortlist } = store.get();
      const hasShort = shortlist.length > 0;
      const year = getYear();
      const inShort = (options) => core.filterProjects(projects, { filter: 'short', shortlist, ...options }).length;
      const otherYears = inShort({}) - inShort({ year });
      yearNote.textContent = otherYears ? `Đang ẩn ${otherYears} dự án Time Entry không thuộc năm ${year}.` : '';
      search.hidden = !hasShort;
      chips.replaceChildren(...(items.length
        ? items.map((p) => h('button', { type: 'button', disabled: busy, title: `${p.code} ${p.name}`, onclick: () => pick(p) },
          h('span', { textContent: labels.get(p.id) })))
        : [h('div', { className: 'muted', textContent: hasShort ? 'Không có dự án phù hợp.' : 'Short list đang trống. Bấm “Sửa short list” để chọn dự án.' })]));
    }

    const unsubscribe = store.subscribe(render);
    render();
    return { host, destroy: () => { unsubscribe(); host.remove(); } };
  }

  root.ZQL.ui = { createDrawer, createPicker };
})(globalThis);
