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

  /** Năm trong hậu tố "_Time Entry_<năm>" của tên dự án; null nếu không phải dự án Time Entry. */
  function timeEntryYear(name) {
    const match = /_\s*time\s*entry\s*_\s*(\d{4})\s*$/i.exec(name || '');
    return match ? Number(match[1]) : null;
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

  /** Tùy chọn của ZAC có dạng "<mã> <tên>"; chỉ nhận khi mã trùng hoàn toàn. */
  function optionHasCode(optionText, code) {
    return String(optionText).trim().split(/\s+/)[0] === code;
  }

  const core = {
    PAGE_LIMIT, normalize, runPool, scanCatalog, historyRange, loggedDates,
    aggregateHistory, mergeProjects, timeEntryYear, shortLabels, filterProjects, formatMinutes, optionHasCode, isoDate,
  };
  root.ZQL = Object.assign(root.ZQL || {}, { core });
  if (typeof module !== 'undefined') module.exports = core;
})(globalThis);
