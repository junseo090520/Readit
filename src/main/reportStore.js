// 독후감의 검증과 저장을 담당한다. 한 편은 { id, date, title, pages, body }이다.
// pages는 '120'이나 '35-80' 형식이며, 적지 않았으면 빈 문자열이다.
const { randomUUID } = require('node:crypto');
const jsonFile = require('./jsonFile');

const PAGES_PATTERN = /^(\d{1,5})(?:\s*[-~–]\s*(\d{1,5}))?$/;

let filePath = null;
let reports = [];

function load(path) {
  filePath = path;
  reports = jsonFile.read(filePath, Array.isArray, []);
}

// 파일에 쓴 다음에만 메모리를 바꿔, 저장에 실패한 글이 저장된 것처럼 보이지 않게 한다.
function commit(next) {
  jsonFile.write(filePath, next);
  reports = next;
  return reports;
}

function getToday() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// 독후감은 당일에만 쓰고 고치고 지울 수 있다. 지난 글은 보기만 한다.
function requireToday(id) {
  const report = reports.find((item) => item.id === id);
  if (!report) throw new Error('독후감을 찾을 수 없어요.');
  if (report.date !== getToday()) throw new Error('지난 독후감은 바꿀 수 없어요.');
}

function normalizePages(input) {
  const text = String(input ?? '').trim();
  if (!text) return '';
  const match = PAGES_PATTERN.exec(text);
  if (!match) throw new Error('페이지는 120이나 35-80처럼 적어 주세요.');
  const [, first, last] = match;
  if (last && Number(last) < Number(first)) throw new Error('끝 페이지가 시작 페이지보다 앞이에요.');
  return last ? `${Number(first)}-${Number(last)}` : String(Number(first));
}

// 새 글의 날짜는 화면에서 받지 않고 저장하는 순간의 날짜로 정한다.
function save({ id, title, pages, body }) {
  if (id) requireToday(id);
  const report = { id: id ?? randomUUID(), date: getToday(), title: String(title).trim(), pages: normalizePages(pages), body: String(body).trim() };
  if (!report.title || !report.body) throw new Error('책 제목과 독후감을 모두 적어 주세요.');
  const exists = reports.some((item) => item.id === report.id);
  return commit(exists ? reports.map((item) => (item.id === report.id ? report : item)) : [...reports, report]);
}

function remove(id) {
  requireToday(id);
  return commit(reports.filter((item) => item.id !== id));
}

const list = () => reports;

module.exports = { load, save, remove, list };
