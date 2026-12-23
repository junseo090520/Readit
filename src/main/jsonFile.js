// JSON 파일을 안전하게 읽고 쓴다.
const fs = require('node:fs');
const path = require('node:path');

// 파일이 없으면 기본값을 반환한다. 내용이 깨졌으면 덮어쓰지 않도록 따로 옮겨 둔다.
function read(filePath, isValid, fallback) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
  try {
    const value = JSON.parse(text);
    if (isValid(value)) return value;
  } catch { /* 아래에서 처리한다 */ }
  fs.renameSync(filePath, `${filePath}.broken-${Date.now()}`);
  return fallback;
}

// 쓰는 도중 꺼져도 기존 파일이 남도록 임시 파일에 쓴 뒤 바꾼다.
function write(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2));
  fs.renameSync(temporary, filePath);
}

module.exports = { read, write };
