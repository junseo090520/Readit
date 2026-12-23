// 독후감의 검증과 저장을 담당한다. 한 편은 { id, date, title, body }이다.
const { randomUUID } = require('node:crypto');
const jsonFile = require('./jsonFile');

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

function save({ id, date, title, body }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('날짜가 올바르지 않습니다.');
  const report = { id: id ?? randomUUID(), date, title: String(title).trim(), body: String(body).trim() };
  if (!report.title || !report.body) throw new Error('책 제목과 독후감을 모두 적어 주세요.');
  const exists = reports.some((item) => item.id === report.id);
  return commit(exists ? reports.map((item) => (item.id === report.id ? report : item)) : [...reports, report]);
}

const remove = (id) => commit(reports.filter((item) => item.id !== id));
const list = () => reports;

module.exports = { load, save, remove, list };
