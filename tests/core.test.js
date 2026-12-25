const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/src/core.js');

const project = (n, extra = {}) => ({ id: n, code: String(9900000 + n), name: `Dự án mẫu ${n}`, client: 'Khách A', ...extra });

// Mô phỏng ZAC: mã đủ 7 số tra chính xác, từ khóa ngắn khớp theo một trường ẩn, tối đa 50 kết quả.
const fakeZac = (all) => async (k) => {
  await new Promise((r) => setImmediate(r));
  return all.filter((p) => p.code === k || p.hidden?.includes(k)).slice(0, 50);
};
const coded = (n, hidden) => ({ id: n, code: `26${String(n).padStart(5, '0')}`, name: `Dự án mẫu ${n}`, client: '', hidden });

test('đọc đủ danh mục, kể cả dự án mà từ khóa ngắn không tìm ra', async () => {
  const all = Array.from({ length: 438 }, (_, i) => coded(i + 1, i % 3 ? String(10000 + i) : undefined));
  let running = 0, peak = 0;
  const zac = fakeZac(all);
  const search = async (k) => { peak = Math.max(peak, ++running); const r = await zac(k); running--; return r; };
  const result = await core.scanCatalog(search, { year: 2026 });
  assert.equal(result.projects.length, 438);
  assert.equal(result.truncated, false);
  assert.ok(peak <= 3);
});

test('dò tiếp sau mã lớn nhất và bắt đầu được năm mới', async () => {
  const all = Array.from({ length: 65 }, (_, i) => coded(i + 1));
  assert.equal((await core.scanCatalog(fakeZac(all), { year: 2026 })).projects.length, 65);
});

test('báo thiếu khi khoảng trống mã quá lớn để dò', async () => {
  const result = await core.scanCatalog(fakeZac([coded(90000, '90000')]), { year: 2026 });
  assert.equal(result.truncated, true);
  assert.equal(result.projects.length, 1);
});

test('lỗi giữa chừng làm cả lượt quét thất bại', async () => {
  await assert.rejects(core.scanCatalog(async (k) => { if (k === '4') throw new Error('x'); return []; }), /x/);
});

test('khoảng lịch sử xử lý đúng cuối tháng và qua năm', () => {
  assert.deepEqual(core.historyRange(new Date(2026, 2, 31), 1), { from: '2026-02-28', anchors: ['2026-03-15', '2026-02-15'] });
  const r = core.historyRange(new Date(2026, 0, 10), 3);
  assert.equal(r.from, '2025-10-10');
  assert.deepEqual(r.anchors, ['2026-01-15', '2025-12-15', '2025-11-15', '2025-10-15']);
});

test('chỉ lấy ngày có giờ trong khoảng, không trùng', () => {
  const items = [
    { Date: '2026-05-02T00:00:00', TimeRequired: 60 }, { Date: '2026-05-02', TimeRequired: 60 },
    { Date: '2026-05-03', TimeRequired: null }, { Date: '2026-04-01', TimeRequired: 60 }];
  assert.deepEqual(core.loggedDates(items, '2026-05-01'), ['2026-05-02']);
});

test('gộp giữ short list, gắn nhãn mới, ngoài danh mục và đã ghi giờ', () => {
  const history = core.aggregateHistory([
    { ...project(1), date: '2026-05-01', minutes: 60 }, { ...project(1), date: '2026-05-03', minutes: 30 },
    { ...project(8), date: '2026-05-02', minutes: 15 }]);
  const merged = core.mergeProjects({
    catalog: [project(1), project(2)], history,
    previous: [project(1), project(5), project(6)], shortlist: [5] });
  const get = (id) => merged.find((p) => p.id === id);
  assert.equal(get(1).minutes, 90);
  assert.equal(get(1).lastDate, '2026-05-03');
  assert.equal(get(1).isNew, false);
  assert.equal(get(2).isNew, true);
  assert.equal(get(5).inCatalog, false);
  assert.equal(get(6), undefined);
  assert.equal(get(8).inCatalog, false);
});

test('lần cập nhật đầu tiên không gắn nhãn mới', () => {
  assert.equal(core.mergeProjects({ catalog: [project(1)], history: new Map() })[0].isNew, false);
});

test('lọc theo nhãn và tìm không dấu, nhiều từ', () => {
  const list = [project(1, { name: 'Kiểm toán Đông Á', lastDate: '2026-05-01' }), project(2)];
  assert.deepEqual(core.filterProjects(list, { query: 'dong kiem' }).map((p) => p.id), [1]);
  assert.deepEqual(core.filterProjects(list, { filter: 'unlogged' }).map((p) => p.id), [2]);
  assert.deepEqual(core.filterProjects(list, { filter: 'short', shortlist: [2] }).map((p) => p.id), [2]);
  assert.deepEqual(core.filterProjects(list, { query: '9900002' }).map((p) => p.id), [2]);
});

test('nhận ra năm của dự án Time Entry', () => {
  assert.equal(core.timeEntryYear('Khách A_Time Entry_2026'), 2026);
  assert.equal(core.timeEntryYear('Khách_A_time entry_2027 '), 2027);
  assert.equal(core.timeEntryYear('Khách A_Contract_2026'), null);
  assert.equal(core.timeEntryYear('Khách A_Time Entry_2026_cũ'), null);
});

test('lọc Time Entry và năm, vẫn giữ dự án loại khác trong short list', () => {
  const list = [
    project(1, { name: 'A_Time Entry_2026' }), project(2, { name: 'A_Time Entry_2027' }),
    project(3, { name: 'A_Contract_2026' }), project(4, { name: 'A_Contract_2027' })];
  const ids = (options) => core.filterProjects(list, options).map((p) => p.id).sort();
  assert.deepEqual(ids({}), [1, 2, 3, 4]);
  assert.deepEqual(ids({ timeEntryOnly: true }), [1, 2]);
  assert.deepEqual(ids({ timeEntryOnly: true, filter: 'short', shortlist: [1, 3] }), [1, 3]);
  assert.deepEqual(ids({ filter: 'short', shortlist: [1, 2, 3], year: 2026 }), [1, 3]);
  assert.deepEqual(ids({ filter: 'short', shortlist: [1, 2, 3], year: 2027 }), [2, 3]);
});

test('rút gọn tên và phân biệt khi trùng', () => {
  const labels = (...names) => [...core.shortLabels(names.map((name, i) => project(i + 1, { name }))).values()];
  assert.deepEqual(labels('KHÁCH A CO.,LTD._Time Entry_2026', 'KHÁCH_B_Contract_2026', 'Tên thường'),
    ['KHÁCH A CO.,LTD.', 'KHÁCH_B', 'Tên thường']);
  assert.deepEqual(labels('A_Time Entry_2026', 'A_Contract_2026'), ['A (Time Entry 2026)', 'A (Contract 2026)']);
  assert.deepEqual(labels('A_Time Entry_2026', 'A_Time Entry_2026'), ['A (9900001)', 'A (9900002)']);
});

test('khớp mã JOB chính xác', () => {
  assert.equal(core.optionHasCode(' 9900001 Tên', '9900001'), true);
  assert.equal(core.optionHasCode('99000011 Tên', '9900001'), false);
});

test('định dạng giờ', () => assert.equal(core.formatMinutes(125), '2:05'));
