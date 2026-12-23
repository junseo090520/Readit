// 다 읽은 책의 제목 목록을 저장한다.
const jsonFile = require('./jsonFile');

const isTitleList = (value) => Array.isArray(value) && value.every((title) => typeof title === 'string');

let filePath = null;
let titles = [];

function load(path) {
  filePath = path;
  titles = jsonFile.read(filePath, isTitleList, []);
}

function save(next) {
  if (!isTitleList(next)) throw new Error('다 읽은 책 목록이 올바르지 않습니다.');
  jsonFile.write(filePath, next);
  titles = next;
  return titles;
}

const list = () => titles;

module.exports = { load, save, list };
