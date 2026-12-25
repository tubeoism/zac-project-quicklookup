// Logic thuần, không đụng tới DOM hay mạng, để chạy được bằng `node --test`.
(function (root) {
  'use strict';

  const PAGE_LIMIT = 50; // ZAC trả tối đa 50 dự án cho mỗi từ khóa
  const CODE_LENGTH = 7; // mã JOB: 2 số cuối của năm + 5 số thứ tự
  const PROBE_AHEAD = 20; // số mã liên tiếp không tồn tại thì coi như hết
  const MAX_GAPS = 500;

  function normalize(text) {
    return String(text ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  /** Chạy hàng đợi với số việc song song giới hạn; việc đang chạy có thể thêm việc mới. */
  async function runPool(initial, concurrency, worker) {
    const queue = [...initial];
    let active = 0;
    let failed = false;
    return new Promise((resolve, reject) => {
      const next = () => {
        if (failed) return;
        if (!queue.length && !active) return resolve();
        while (queue.length && active < concurrency) {
          active++;
          Promise.resolve(worker(queue.shift(), (item) => queue.push(item))).then(
            () => { active--; next(); },
            (error) => { failed = true; reject(error); }
          );
        }
      };
      next();
    });
  }

  /**
   * Đọc toàn bộ danh mục. search(keyword) trả về [{ id, code, name, client }].
   *
   * ZAC không có lệnh liệt kê tất cả: từ khóa trống trả về rỗng, và từ khóa một phần
   * không khớp theo mã JOB. Chỉ mã đủ 7 số mới tra chính xác. Vì vậy làm hai bước:
   * 1. Quét từ khóa số, chia nhỏ khi kết quả chạm giới hạn, để gom nhanh phần lớn dự án.
   * 2. Tra chính xác từng mã còn khuyết và các mã ngay sau mã lớn nhất của mỗi năm.
   */
  async function scanCatalog(search, { concurrency = 3, onProgress, year = new Date().getFullYear() } = {}) {
    const found = new Map();
    const codes = new Set();
    let truncated = false;
    const lookup = async (keyword) => {
      const items = await search(keyword);
      for (const item of items) {
        found.set(item.id, item);
        codes.add(item.code);
      }
      onProgress?.({ count: found.size });
      return items;
    };

    await runPool([...'0123456789'], concurrency, async (keyword, push) => {
      const items = await lookup(keyword);
      if (items.length < PAGE_LIMIT) return;
      if (keyword.length < CODE_LENGTH) for (const d of '0123456789') push(keyword + d);
    });

    const serialLength = CODE_LENGTH - 2;
    const prefixes = new Set([String(year).slice(-2)]);
    for (const code of codes) if (/^\d{7}$/.test(code)) prefixes.add(code.slice(0, 2));
    for (const prefix of prefixes) {
      const codeOf = (n) => prefix + String(n).padStart(serialLength, '0');
      const maxSerial = () => Math.max(0, ...[...codes]
        .filter((c) => c.length === CODE_LENGTH && c.startsWith(prefix)).map((c) => Number(c.slice(2))));
      let checked = 0;
      let gaps = 0;
      // Mỗi vòng dò tới quá mã lớn nhất đã biết; dừng khi không còn mã mới phía sau.
      for (let max = maxSerial(); checked < max + PROBE_AHEAD; max = maxSerial()) {
        const missing = [];
        for (let n = checked + 1; n <= max + PROBE_AHEAD; n++) if (!codes.has(codeOf(n))) missing.push(codeOf(n));
        checked = max + PROBE_AHEAD;
        gaps += missing.length;
        if (gaps > MAX_GAPS) { truncated = true; break; }
        await runPool(missing, concurrency, lookup);
      }
    }
    return { projects: [...found.values()], truncated };
  }

  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  /** Ngày bắt đầu và ngày đại diện của từng tháng cần đọc lịch. */
  function historyRange(today, months) {
    const y = today.getFullYear();
    const m = today.getMonth();
    const lastDay = new Date(y, m - months + 1, 0).getDate();
    const from = isoDate(new Date(y, m - months, Math.min(today.getDate(), lastDay)));
    const anchors = [];
    for (let i = 0; i <= months; i++) anchors.push(isoDate(new Date(y, m - i, 15)));
    return { from, anchors };
  }

  /** Các ngày có giờ công trong lịch, bỏ trùng do lịch 42 ngày chồng lên nhau. */
  function loggedDates(calendarItems, from) {
    const dates = new Set();
    for (const item of calendarItems) {
      const date = String(item.Date ?? '').slice(0, 10);
      if (date >= from && item.TimeRequired > 0) dates.add(date);
    }
    return [...dates].sort();
  }

  /** entries: [{ id, code, name, date, minutes }] */
  function aggregateHistory(entries) {
    const byId = new Map();
    for (const e of entries) {
      const cur = byId.get(e.id);
      if (!cur) {
        byId.set(e.id, { id: e.id, code: e.code, name: e.name, minutes: e.minutes, lastDate: e.date });
      } else {
        cur.minutes += e.minutes;
        if (e.date > cur.lastDate) cur.lastDate = e.date;
      }
    }
    return byId;
  }

  /** Gộp danh mục mới với lịch sử; giữ lại dự án trong short list dù đã rời danh mục. */
  function mergeProjects({ catalog, history, previous = [], shortlist = [] }) {
    const known = new Set(previous.map((p) => p.id));
    const merged = new Map();
    const add = (p, inCatalog) => {
      const h = history.get(p.id);
      merged.set(p.id, {
        id: p.id,
        code: p.code,
        name: p.name,
        client: p.client || '',
        inCatalog,
        minutes: h ? h.minutes : 0,
        lastDate: h ? h.lastDate : null,
        isNew: known.size > 0 && !known.has(p.id),
      });
    };
    for (const p of catalog) add(p, true);
    for (const p of history.values()) if (!merged.has(p.id)) add(p, false);
    const starred = new Set(shortlist);
    for (const p of previous) if (starred.has(p.id) && !merged.has(p.id)) add(p, false);
    return [...merged.values()];
  }

  /**
   * Tên ngắn để hiện trong form: bỏ mã và hậu tố "_<loại>_<năm>". Nếu hai dự án thành trùng tên
   * thì thêm lại loại, vẫn trùng nữa thì thêm mã, để không chọn nhầm.
   */
  function shortLabels(projects) {
    const parts = projects.map((p) => {
      const match = /^(.+?)_([^_]+)_(\d{4})\s*$/.exec(p.name);
      const name = (match ? match[1] : p.name).trim();
      return { p, name, kind: match ? `${name} (${match[2].trim()} ${match[3]})` : name };
    });
    const count = (key) => parts.reduce((m, x) => m.set(normalize(x[key]), (m.get(normalize(x[key])) || 0) + 1), new Map());
    const names = count('name');
    const kinds = count('kind');
    return new Map(parts.map(({ p, name, kind }) => [p.id,
      names.get(normalize(name)) === 1 ? name
        : kinds.get(normalize(kind)) === 1 ? kind
          : `${name} (${p.code})`]));
  }

  function matches(project, terms) {
    const text = normalize(`${project.code} ${project.name} ${project.client}`);
    return terms.every((t) => text.includes(t));
  }

  /** Trang Báo cáo Công việc: địa chỉ bắt đầu bằng /<công ty>/b/daily_report, khớp với manifest. */
  const isDailyReport = (path) => /^\/[^/]+\/b\/daily_report/.test(path);

  /** Năm trong hậu tố "_Time Entry_<năm>" của tên dự án; null nếu không phải dự án Time Entry. */
  function timeEntryYear(name) {
    const match = /_\s*time\s*entry\s*_\s*(\d{4})\s*$/i.exec(name || '');
    return match ? Number(match[1]) : null;
  }

  /** Chia nhóm theo năm ở cuối tên ("_<năm>"): firstYear đứng đầu, rồi năm mới tới cũ, cuối cùng là không có năm. */
  function groupByYear(projects, firstYear) {
    const groups = new Map();
    for (const p of projects) {
      const match = /_(\d{4})\s*$/.exec(p.name);
      const year = match ? Number(match[1]) : null;
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(p);
    }
    const rank = (year) => (year === firstYear ? Infinity : year ?? -Infinity);
    return [...groups].map(([year, items]) => ({ year, items }))
      .sort((a, b) => (rank(b.year) > rank(a.year) ? 1 : -1));
  }

  /**
   * filter: all | logged | unlogged | short
   * timeEntryOnly: chỉ giữ dự án Time Entry; dự án trong short list vẫn hiện khi filter là short.
   * year: bỏ dự án Time Entry của năm khác; dự án loại khác không bị ảnh hưởng.
   */
  function filterProjects(projects, { query = '', filter = 'all', shortlist = [], timeEntryOnly = false, year = null } = {}) {
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const starred = new Set(shortlist);
    return projects
      .filter((p) => {
        if (filter === 'logged' && !p.lastDate) return false;
        if (filter === 'unlogged' && p.lastDate) return false;
        if (filter === 'short' && !starred.has(p.id)) return false;
        const entryYear = timeEntryYear(p.name);
        if (timeEntryOnly && filter !== 'short' && entryYear === null) return false;
        if (year !== null && entryYear !== null && entryYear !== year) return false;
        return matches(p, terms);
      })
      .sort((a, b) =>
        (b.lastDate || '').localeCompare(a.lastDate || '') || b.code.localeCompare(a.code));
  }

  function formatMinutes(minutes) {
    return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`;
  }

  // Năm hạng mục doanh thu của dự án Time Entry. key là phần chữ cái trong nhãn của ZAC.
  const SALES_KINDS = [
    { label: 'BKP', title: 'Bookkeeping', key: 'bookkeeping' },
    { label: 'Tax', title: 'Tax Filing', key: 'taxfiling' },
    { label: 'Retainer', title: 'In Scope of Contractual Work', key: 'inscopeofcontractualwork' },
    { label: 'Retainer Extra', title: 'Out Scope of Contractual Work', key: 'outscopeofcontractualwork' },
    { label: 'PJ', title: 'Project (Spot)', key: 'projectspot' },
  ];
  // Hạng mục của dự án Indirect (việc nội bộ, không tính cho khách hàng).
  const INDIRECT_KINDS = [
    { label: 'Admin', title: 'Admin Work', key: 'adminwork' },
    { label: 'Meeting', title: 'Internal Meeting', key: 'internalmeeting' },
    { label: 'Training', title: 'Training', key: 'training' },
    { label: 'Proposal', title: 'Proposal (Potential)', key: 'proposalpotential' },
    { label: 'Leave/Moving', title: 'Leave/Moving time', key: 'leavemovingtime' },
  ];
  /** Nhận tên dự án, hoặc chữ trong ô Dự án của ZAC ("<mã> <tên>"). */
  const isIndirect = (text) => /^\s*(\d+\s+)?indirect\s*(_|$)/i.test(text || '');
  const salesKindsFor = (projectText) => (isIndirect(projectText) ? INDIRECT_KINDS : SALES_KINDS);
  const isSalesKind = (text, kind) => normalize(text).replace(/[^a-z]/g, '').includes(kind.key);

  const DEFAULT_DURATIONS = [30, 60, 120, 240, 480];

  /** ZAC làm tròn giờ công theo bước 15 phút, nên mức chọn nhanh phải là bội số của 15. */
  const TIME_STEP = 15;

  const WORKDAY = 480;

  /**
   * Giờ còn lại của ngày 8 tiếng. rows: số phút từng dòng ZAC đã lưu; editing: số phút ban đầu của
   * dòng đang sửa (dòng này không tính là "công việc khác"). left làm tròn xuống theo bước 15 phút.
   */
  function remainingTime(rows, editing = null) {
    const others = [...rows];
    const own = others.indexOf(editing);
    if (own >= 0) others.splice(own, 1);
    const used = others.reduce((sum, minutes) => sum + minutes, 0);
    const left = Math.max(0, WORKDAY - used);
    return { used, left: left - (left % TIME_STEP) };
  }

  /** 30 → "30'", 60 → "1h", 90 → "1h30". */
  function durationLabel(minutes) {
    if (minutes < 60) return `${minutes}'`;
    return `${Math.floor(minutes / 60)}h${minutes % 60 ? pad(minutes % 60) : ''}`;
  }

  /** Đọc "30'", "1h", "1h30", "1:30", "1,5h"; số trơn tới 12 là giờ, lớn hơn là phút. Sai thì trả về null. */
  function parseDuration(text) {
    const value = String(text).trim().toLowerCase().replace(',', '.');
    let match;
    let minutes = NaN;
    if ((match = /^(\d+)\s*(?:'|p|ph|phút|m|min)$/.exec(value))) minutes = Number(match[1]);
    else if ((match = /^(\d+)\s*[h:]\s*([0-5]?\d)\s*'?$/.exec(value))) minutes = match[1] * 60 + Number(match[2]);
    else if ((match = /^(\d+(?:\.\d+)?)\s*(h?)$/.exec(value))) {
      minutes = match[2] || match[1] <= 12 ? Math.round(match[1] * 60) : Number(match[1]);
    }
    return Number.isInteger(minutes) && minutes > 0 && minutes <= 1440 ? minutes : null;
  }

  /** Tùy chọn của ZAC có dạng "<mã> <tên>"; chỉ nhận khi mã trùng hoàn toàn. */
  function optionHasCode(optionText, code) {
    return String(optionText).trim().split(/\s+/)[0] === code;
  }

  const core = {
    PAGE_LIMIT, normalize, runPool, scanCatalog, historyRange, loggedDates,
    aggregateHistory, mergeProjects, isDailyReport, timeEntryYear, groupByYear, shortLabels, filterProjects, formatMinutes, optionHasCode, isoDate,
    SALES_KINDS, INDIRECT_KINDS, isIndirect, salesKindsFor, isSalesKind, DEFAULT_DURATIONS, TIME_STEP, remainingTime, durationLabel, parseDuration,
  };
  root.ZQL = Object.assign(root.ZQL || {}, { core });
  if (typeof module !== 'undefined') module.exports = core;
})(globalThis);
