// Máy chủ demo: phục vụ file tĩnh và giả lập API của ZAC bằng dữ liệu bịa.
// Chạy: node tests/demo/serve.js, rồi mở http://127.0.0.1:8765/demo/b/daily_report
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };

const clients = ['Công ty Mẫu An Bình', 'Demo Trading Co., Ltd', 'Công ty Mẫu Hoa Sen', 'Example Foods JSC',
  'Công ty Mẫu Sao Mai', 'Sample Logistics', 'Công ty Mẫu Đông Á', 'Placeholder Tech'];
const year = new Date().getFullYear();
const suffixes = [`Time Entry_${year}`, `Time Entry_${year + 1}`, `Time Entry_${year}`, `Contract_${year}`];
const projects = Array.from({ length: 64 }, (_, i) => ({
  Id: i + 1,
  Item: {
    Code: String(year % 100).padStart(2, '0') + String(i + 1).padStart(5, '0'),
    Name: `${clients[Math.floor(i / 4) % clients.length]}_${suffixes[i % 4]}`,
    Client: { Name1: clients[Math.floor(i / 4) % clients.length] },
  },
}));
projects.push({ Id: 65, Item: { Code: String(year % 100).padStart(2, '0') + '00065', Name: `Indirect_Time Entry_${year}`, Client: { Name1: '' } } });
const salesOf = (id) => (id === 65 ? ['Admin Work', 'Internal Meeting', 'Training', 'Proposal (Potential)', 'Leave/Moving time'] : id % 4 === 0 ? ['Phí hợp đồng']
  : ['Bookkeeping', 'Tax Filing', 'In Scope of Contractual Work', 'Out Scope of Contractual Work', 'Project(Spot)'])
  .map((Label, i) => ({ Id: id * 10 + i, Label }));

const day = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const logged = new Map([1, 2, 3, 6, 8, 9, 14, 20].map((n) => [iso(Date.now() - n * day), [(n * 7) % 60 + 1, 60 + n * 15]]));
logged.set(iso(Date.now() - 4 * day), [65, 45]);
logged.set(iso(Date.now() - 30 * day), [1, 480]);

function api(route, params) {
  if (route === 'reference/project') {
    const k = params.get('Keyword');
    return { Value: k ? projects.filter((p) => p.Item.Code === k || String(10000 + p.Id).includes(k)).slice(0, 50) : [] };
  }
  if (route === 'reference/daily_report_project_sales') return { Value: salesOf(Number(params.get('IdProject'))) };
  const match = route.match(/^daily_report\/daily_reports\/([\d-]+)(\/calendar)?$/);
  if (!match) return null;
  if (match[2]) {
    const start = Date.parse(match[1].slice(0, 8) + '01');
    return { Items: Array.from({ length: 31 }, (_, i) => iso(start + i * day))
      .map((Date) => ({ Date, TimeRequired: logged.get(Date)?.[1] ?? null })) };
  }
  const [id, minutes] = logged.get(match[1]) || [];
  const p = projects[id - 1];
  return { DailyReportDataList: p ? [{ TimeRequired: minutes, Project: { Id: p.Id, Code: p.Item.Code, Name: p.Item.Name } }] : [] };
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const route = url.pathname.split('/b/api/v2/')[1];
  if (route) {
    const body = req.method === 'GET' ? api(route, url.searchParams) : null;
    res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
    return setTimeout(() => res.end(JSON.stringify(body)), 15);
  }
  const file = url.pathname.startsWith('/demo/')
    ? path.join(__dirname, 'index.html')
    : path.join(root, decodeURIComponent(url.pathname));
  const type = types[path.extname(file)];
  if (!file.startsWith(root + path.sep) || !type || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': `${type}; charset=utf-8` });
  fs.createReadStream(file).pipe(res);
}).listen(8765, '127.0.0.1', () => console.log('http://127.0.0.1:8765/demo/b/daily_report'));
