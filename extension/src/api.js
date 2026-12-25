// Đọc dữ liệu từ ZAC bằng phiên đăng nhập sẵn có. File này chỉ gửi lệnh GET.
(function (root) {
  'use strict';
  const { core } = root.ZQL;

  class SyncError extends Error {}

  const base = () => `/${location.pathname.split('/')[1]}/b/api/v2/`;

  async function get(path, signal) {
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(base() + path, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          signal,
        });
      } catch (error) {
        if (error.name === 'AbortError') throw error;
        if (attempt < 2) { // rớt mạng thoáng qua: thử lại thay vì bỏ cả lượt cập nhật
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          signal?.throwIfAborted();
          continue;
        }
        throw new SyncError('Không kết nối được tới ZAC. Hãy kiểm tra mạng rồi thử lại.');
      }
      if ((response.status >= 500 || response.status === 429) && attempt < 2) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        signal?.throwIfAborted();
        continue;
      }
      const isJson = (response.headers.get('content-type') || '').includes('json');
      if (response.status === 401 || response.status === 403 || (response.ok && !isJson)) {
        throw new SyncError('Phiên đăng nhập ZAC đã hết hạn. Hãy tải lại trang và đăng nhập.');
      }
      if (!response.ok) throw new SyncError(`ZAC trả về lỗi ${response.status}.`);
      return response.json();
    }
  }

  async function searchProjects(keyword, date, signal) {
    const query = `$top=${core.PAGE_LIMIT}&BaseDate=${date}&Keyword=${encodeURIComponent(keyword)}`;
    const data = await get(`reference/project?${query}`, signal);
    if (!Array.isArray(data?.Value)) throw new SyncError('Dữ liệu dự án của ZAC có cấu trúc lạ.');
    // Chỉ giữ các trường cần dùng; bỏ doanh thu và thông tin nhân sự.
    return data.Value.map(({ Id, Item }) => ({
      id: Id,
      code: Item.Code,
      name: Item.Name,
      client: Item.Client?.Name1 || Item.ShortNameClient || '',
    }));
  }

  async function projectExists(code, date) {
    return (await searchProjects(code, date)).some((p) => p.code === code);
  }

  async function readHistory(months, today, signal, onProgress) {
    const { from, anchors } = core.historyRange(today, months);
    const calendar = [];
    await core.runPool(anchors, 3, async (date) => {
      const data = await get(`daily_report/daily_reports/${date}/calendar`, signal);
      if (!Array.isArray(data?.Items)) throw new SyncError('Dữ liệu lịch của ZAC có cấu trúc lạ.');
      calendar.push(...data.Items);
    });
    const dates = core.loggedDates(calendar, from);
    const entries = [];
    let done = 0;
    await core.runPool(dates, 3, async (date) => {
      const day = await get(`daily_report/daily_reports/${date}`, signal);
      for (const row of day.DailyReportDataList || []) {
        if (!row.Project) continue;
        entries.push({
          id: row.Project.Id,
          code: row.Project.Code,
          name: row.Project.Name,
          date,
          minutes: row.TimeRequired || 0,
        });
      }
      onProgress({ done: ++done, total: dates.length });
    });
    return core.aggregateHistory(entries);
  }

  /** Số phút của từng dòng công việc ZAC đã lưu trong ngày. */
  async function dayMinutes(date) {
    const day = await get(`daily_report/daily_reports/${date}`);
    if (!Array.isArray(day?.DailyReportDataList)) throw new SyncError('Dữ liệu ngày của ZAC có cấu trúc lạ.');
    return day.DailyReportDataList.map((row) => row.TimeRequired || 0);
  }

  async function sync({ months, signal, onProgress = () => {} }) {
    const today = new Date();
    onProgress('Đang đọc lịch sử giờ công…');
    const history = await readHistory(months, today, signal, ({ done, total }) =>
      onProgress(`Đang đọc lịch sử giờ công: ${done}/${total} ngày`));
    onProgress('Đang đọc danh mục dự án…');
    const { projects, truncated } = await core.scanCatalog(
      (keyword) => searchProjects(keyword, core.isoDate(today), signal),
      { onProgress: ({ count }) => onProgress(`Đang đọc danh mục: ${count} dự án`) });
    signal?.throwIfAborted();
    if (!projects.length) throw new SyncError('ZAC không trả về dự án nào. Danh sách cũ được giữ nguyên.');
    return { catalog: projects, history, truncated };
  }

  root.ZQL.api = { sync, projectExists, dayMinutes, SyncError };
})(globalThis);
