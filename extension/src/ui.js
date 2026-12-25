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
    .year { border: 0; border-radius: 0; background: none; font-weight: 600; text-align: left; padding: 4px 2px; }
    .year::before { content: "▾"; display: inline-block; width: 16px; }
    .year[aria-expanded=false]::before { content: "▸"; }
    .list li.group { padding: 0; background: #f1f6f7; position: sticky; top: 0; }
    .list .year { width: 100%; padding: 8px 18px; }
    .chips .year { grid-column: 1 / -1; }
    .empty { padding: 28px 16px; text-align: center; color: #56666f; }
    dialog { width: min(380px, calc(100vw - 32px)); padding: 20px; border: 1px solid #b9c4cc; border-radius: 8px; background: #fff;
      color: #1d2a30; font-size: 13px; line-height: 1.5; box-shadow: 0 12px 40px rgba(20,40,50,.28); }
    dialog::backdrop { background: rgba(20,40,50,.4); }
    dialog h3 { margin: 0 0 6px; font-size: 16px; }
    dialog p { margin: 0 0 18px; }
    dialog .row { justify-content: flex-end; }
    button.danger { background: #a3261b; border-color: #a3261b; color: #fff; font-weight: 600; }
    button.danger:hover:not(:disabled) { background: #861d14; }
    .stale { display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 8px 10px;
      background: #fbe9d3; color: #5f3700; border-radius: 4px; }
    .picker .stale { margin-bottom: 8px; }
    footer { padding: 8px 16px; border-top: 1px solid #dbe2e6; display: flex; justify-content: space-between; align-items: center; }
    .picker { margin: 0 0 8px; padding: 10px; background: #f1f6f7; border: 1px solid #cfdde1; border-radius: 4px;
      color: #1d2a30; font-size: 13px; line-height: 1.4; }
    .picker .chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 8px; max-height: 168px; overflow: auto; }
    .chips button { text-align: left; }
    .chips button span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
    .chips .muted { grid-column: 1 / -1; }
    .quick { display: grid; grid-template-columns: 76px repeat(5, minmax(0, 1fr)); gap: 6px; align-items: center; margin-top: 8px; }
    .quick.six { grid-template-columns: 76px repeat(6, minmax(0, 1fr)); }
    .quick button { padding: 6px 4px; }
    .quick button[aria-pressed=true] { background: #dcecef; border-color: #0b6474; font-weight: 600; }
    button.indirect { background: #ffe38a; border-color: #c99700; }
    button.indirect:hover:not(:disabled) { background: #ffd95c; }
    .quick .link { padding: 0; text-align: left; }
    .times { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 8px 0 4px; }
    .times input { width: 100%; border: 1px solid #b9c4cc; border-radius: 4px; padding: 6px 8px; }
    summary { cursor: pointer; }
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

  const yearButton = ({ year, items }, open, onclick) =>
    h('button', { type: 'button', className: 'year', ariaExpanded: String(open), 'data-year': String(year),
      textContent: `${year === null ? 'Không có năm' : `Năm ${year}`} (${items.length})`, onclick });

  /** Vẽ lại danh sách mà không làm mất tiêu điểm bàn phím ở tiêu đề năm. */
  function replaceItems(container, nodes) {
    const year = container.getRootNode().activeElement?.dataset.year;
    container.replaceChildren(...nodes);
    if (year) container.querySelector(`[data-year="${year}"]`)?.focus();
  }

  /** Lời nhắc khi tiện ích vừa được tải lại hay cập nhật trong lúc trang đang mở. */
  const staleNotice = () => h('div', { className: 'stale', role: 'alert', hidden: true },
    h('span', { textContent: 'Tiện ích vừa được cập nhật. Hãy tải lại trang để dùng tiếp.' }),
    h('button', { type: 'button', textContent: 'Tải lại trang', onclick: () => location.reload() }));

  /** Hộp xác nhận của tiện ích, thay cho confirm() của trình duyệt. Esc hoặc bấm ra ngoài là hủy. */
  function askConfirm(shadow, { title, text, action }) {
    return new Promise((resolve) => {
      const heading = h('h3', { id: 'confirm-title', textContent: title });
      const body = h('p', { id: 'confirm-text', textContent: text });
      const dialog = h('dialog', { 'aria-labelledby': 'confirm-title', 'aria-describedby': 'confirm-text',
        onkeydown: (e) => { if (e.key === 'Escape') e.stopPropagation(); }, // không đóng luôn cả ngăn
        onclick: (e) => {
          const box = dialog.getBoundingClientRect();
          const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
          if (e.target === dialog && !inside) dialog.close();
        },
        onclose: () => { dialog.remove(); resolve(dialog.returnValue === 'yes'); } },
      heading, body,
      h('div', { className: 'row' },
        h('button', { type: 'button', autofocus: true, textContent: 'Hủy', onclick: () => dialog.close() }),
        h('button', { type: 'button', className: 'danger', textContent: action, onclick: () => dialog.close('yes') })));
      shadow.append(dialog);
      dialog.showModal();
    });
  }

  const formatDate = (iso) => iso.split('-').reverse().join('/');

  function createDrawer(store, actions) {
    const { host, shadow } = shadowHost('drawer');
    let filter = 'all';
    let busy = false;

    const stale = staleNotice();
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
    // Năm mức giờ công cho nút chọn nhanh trong form.
    const timeInputs = core.DEFAULT_DURATIONS.map((_, i) => h('input', { type: 'text', ariaLabel: `Mức giờ công ${i + 1}`, onchange: () => {
      const minutes = core.parseDuration(timeInputs[i].value);
      if (minutes === null || minutes % core.TIME_STEP) {
        timeInputs[i].value = core.durationLabel(store.get().durations[i]);
        return setStatus("Mức giờ công không hợp lệ. Hãy nhập bội số của 15 phút, như 30', 1h, 1h30.", true);
      }
      setStatus('');
      timeInputs[i].value = core.durationLabel(minutes);
      store.setDurations(store.get().durations.with(i, minutes));
    } }));
    const timesSummary = h('summary');
    const times = h('details', {}, timesSummary, h('div', { className: 'times' }, ...timeInputs),
      h('span', { className: 'muted', textContent: "Bội số của 15 phút, như 30', 1h, 1h30. " }),
      h('button', { type: 'button', className: 'link', textContent: 'Về mặc định', onclick: () => store.setDurations(core.DEFAULT_DURATIONS) }));
    const list = h('ul', { className: 'list' });
    const count = h('span', { className: 'muted' });
    const clearButton = h('button', { type: 'button', className: 'link', textContent: 'Xóa dữ liệu trên máy', onclick: async () => {
      const agreed = await askConfirm(shadow, {
        title: 'Xóa dữ liệu trên máy?',
        text: 'Danh mục dự án, short list và các tùy chọn của bạn trong tiện ích sẽ bị xóa khỏi máy này và không khôi phục được. Dữ liệu trên ZAC không bị ảnh hưởng.',
        action: 'Xóa dữ liệu',
      });
      if (!agreed) return;
      await store.clear();
      setStatus(store.isStale() ? '' : 'Đã xóa dữ liệu trên máy.');
    } });

    shadow.append(h('section', { className: 'drawer', role: 'dialog', ariaLabel: 'Danh sách dự án' },
      h('header', {}, h('h2', { textContent: 'Danh sách dự án' }),
        h('button', { type: 'button', className: 'close', ariaLabel: 'Đóng', textContent: '×', onclick: () => toggle(false) })),
      h('div', { className: 'panel' }, stale,
        h('label', { className: 'switch' }, showAll, 'Hiện tất cả dự án, không chỉ Time Entry'),
        h('div', { className: 'row' }, syncButton, stopButton, months),
        updated, times, status,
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
        if (!result) return setStatus(''); // tiện ích đã bị ngắt, lời nhắc tải lại trang đang hiện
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
      stale.hidden = !store.isStale();
      syncButton.disabled = months.disabled = clearButton.disabled = busy;
      stopButton.hidden = !busy;
      updated.textContent = updatedAt
        ? `Cập nhật lúc ${new Date(updatedAt).toLocaleString('vi-VN')}. Nhãn giờ công là của bạn, trong ${syncedMonths} tháng.`
        : 'Chưa có dữ liệu. Bấm “Cập nhật danh sách” để đọc từ ZAC.';
      showAll.checked = store.get().showAll;
      const { durations } = store.get();
      timesSummary.textContent = `Mức giờ công chọn nhanh: ${durations.map(core.durationLabel).join(', ')}`;
      timeInputs.forEach((input, i) => { if (input !== shadow.activeElement) input.value = core.durationLabel(durations[i]); });
      const labels = { all: 'Tất cả', logged: 'Đã ghi giờ', unlogged: 'Chưa ghi giờ', short: 'Short list' };
      tabs.replaceChildren(...Object.entries(labels).map(([key, label]) =>
        h('button', { type: 'button', textContent: `${label} (${view(key).length})`, ariaPressed: String(filter === key),
          onclick: () => { filter = key; render(); } })));
      addLogged.hidden = !view('logged').some((p) => !starred.has(p.id));
      const shown = view(filter, search.value);
      const scroll = list.scrollTop;
      const rows = (items) => items.map((p) => renderItem(p, starred));
      // Tab Short list chia nhóm theo năm; khi đang tìm thì mở hết để không sót kết quả.
      const grouped = () => core.groupByYear(shown, new Date().getFullYear()).flatMap((group) => {
        const open = !!search.value.trim() || !store.get().collapsedYears.includes(group.year);
        return [h('li', { className: 'group' }, yearButton(group, open, () => store.toggleYear(group.year))),
          ...(open ? rows(group.items) : [])];
      });
      replaceItems(list, (shown.length
        ? (filter === 'short' ? grouped() : rows(shown))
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
    function editTimes() {
      toggle(true);
      times.open = true;
      timeInputs[0].focus();
      timeInputs[0].select();
    }
    return { toggle, editTimes };
  }

  function createPicker(store, { onPick, onSales, onTime, onRemaining, getCurrent, onManage, onEditTimes, getYear }) {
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
    const stale = staleNotice();
    const chips = h('div', { className: 'chips' });
    const status = h('div', { className: 'status', role: 'status' });
    // Bộ nút đổi theo dự án trong form: dự án Indirect có hạng mục riêng.
    let salesKinds = core.SALES_KINDS;
    const salesButtons = salesKinds.map((_, i) => h('button', { type: 'button',
      onclick: () => run('Đang chọn hạng mục…', () => onSales(salesKinds[i])) }));
    const salesRow = h('div', { className: 'quick', role: 'group', ariaLabel: 'Hạng mục Doanh thu' },
      h('span', { textContent: 'Doanh thu' }), ...salesButtons);
    const timeButtons = core.DEFAULT_DURATIONS.map((_, i) => h('button', { type: 'button',
      onclick: () => run('', () => onTime(store.get().durations[i])) }));
    const remaining = h('button', { type: 'button', className: 'indirect', textContent: 'Remaining',
      title: '8 tiếng trừ giờ của các công việc khác đã ghi trong ngày', onclick: () => run('Đang tính giờ còn lại…', onRemaining) });
    const timeRow = h('div', { className: 'quick', role: 'group', ariaLabel: 'Giờ công' },
      h('button', { type: 'button', className: 'link', textContent: 'Giờ công', title: 'Sửa 5 mức giờ công', onclick: onEditTimes }), ...timeButtons, remaining);
    shadow.append(h('div', { className: 'picker' }, stale,
      h('div', { className: 'row' }, search,
        h('button', { type: 'button', className: 'link', textContent: 'Sửa short list', onclick: onManage })),
      chips, salesRow, timeRow, status));

    // Trong form, năm của ngày đang ghi mở sẵn, các năm khác thu gọn cho tới khi bấm mở.
    const toggled = new Set();
    const isOpen = (year) => !!search.value.trim() || (year === getYear()) !== toggled.has(year);
    const groups = () => {
      const { projects, shortlist } = store.get();
      const clients = projects.filter((p) => !core.isIndirect(p.name));
      return core.groupByYear(core.filterProjects(clients, { query: search.value, filter: 'short', shortlist, year: getYear() }), getYear());
    };
    // Indirect ai cũng dùng nên luôn đứng đầu, không cần có trong short list.
    const indirect = () => core.filterProjects(store.get().projects.filter((p) => core.isIndirect(p.name)), { query: search.value, year: getYear() });
    const shown = () => [...indirect(), ...groups().flatMap((group) => group.items)];

    const pick = (project) => run('Đang điền dự án…', async () => {
      const { complete } = await onPick(project);
      return complete ? '' : 'Đã điền dự án. Hãy chọn Hạng mục Doanh thu.';
    });

    /** Chạy từng thao tác một; action trả về câu cần báo, nếu có. */
    async function run(text, action) {
      if (busy) return;
      busy = true;
      status.classList.remove('error');
      status.textContent = text;
      render();
      try {
        status.textContent = (await action()) || '';
      } catch (error) {
        status.classList.add('error');
        status.textContent = error.message;
      } finally {
        busy = false;
        render();
      }
    }

    /** Đánh dấu nút trùng với giá trị đang có trong form. */
    function mark() {
      const { project, sales, minutes } = getCurrent();
      salesKinds = core.salesKindsFor(project);
      remaining.hidden = salesKinds !== core.INDIRECT_KINDS;
      timeRow.classList.toggle('six', !remaining.hidden);
      salesKinds.forEach((kind, i) => {
        const button = salesButtons[i];
        button.textContent = kind.label;
        button.title = kind.title;
        button.ariaPressed = String(core.isSalesKind(sales, kind));
      });
      store.get().durations.forEach((value, i) => { timeButtons[i].ariaPressed = String(value === minutes); });
    }

    function render() {
      stale.hidden = !store.isStale();
      store.get().durations.forEach((value, i) => { timeButtons[i].textContent = core.durationLabel(value); });
      for (const button of [...salesButtons, ...timeButtons, remaining]) button.disabled = busy;
      mark();
      const items = shown();
      const labels = core.shortLabels(items);
      const hasShort = store.get().shortlist.length > 0;
      const year = getYear();
      search.hidden = !hasShort;
      const buttons = (list) => list.map((p) => h('button', { type: 'button', className: core.isIndirect(p.name) ? 'indirect' : '', disabled: busy, title: `${p.code} ${p.name}`, onclick: () => pick(p) },
          h('span', { textContent: labels.get(p.id) })));
      const byYear = groups();
      // Chỉ có đúng năm đang ghi thì không cần tiêu đề.
      const plain = byYear.length === 1 && byYear[0].year === year;
      const clients = byYear.flatMap((group) => group.items);
      replaceItems(chips, [...buttons(indirect()), ...(clients.length
        ? (plain ? buttons(clients) : byYear.flatMap((group) => [
          yearButton(group, isOpen(group.year), () => {
            if (!toggled.delete(group.year)) toggled.add(group.year);
            render();
          }),
          ...(isOpen(group.year) ? buttons(group.items) : [])]))
        : hasShort && search.value.trim() && items.length ? []
        : [h('div', { className: 'muted', textContent: hasShort ? (search.value.trim() ? 'Không có dự án phù hợp.' : `Short list chưa có dự án cho năm ${year}.`) : 'Short list đang trống. Bấm “Sửa short list” để chọn dự án.' })])]);
    }

    const unsubscribe = store.subscribe(render);
    render();
    return { host, mark, destroy: () => { unsubscribe(); host.remove(); } };
  }

  root.ZQL.ui = { createDrawer, createPicker };
})(globalThis);
