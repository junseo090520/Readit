const api = window.readit;
const $ = (id) => document.getElementById(id);

const COLUMN_WIDTH = 17; // style.css의 --cell + --gap
const MAX_WEEKS = 53;
const MONTH_LABEL_COLUMNS = 2;
const MAX_SUGGESTIONS = 5;
// 하루에 쓴 글자 수가 이 값 이상일 때마다 잔디가 한 단계씩 진해진다.
const LEVEL_LENGTHS = [1, 150, 400, 800];
const ARROW_DAYS = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

let reports = [];
let finishedTitles = [];
let today = toKey(new Date());
let selected = today;
let editing = null; // 편집 중인 글 { id, date }. 새 글이면 id가 없다.
let removeArmed = false;
let finishedTouched = false; // 이 글을 쓰면서 '다 읽음'을 직접 눌렀는지
let highlighted = 0; // 제목 추천 목록에서 고른 줄

function toKey(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toDate(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDays(key, days) {
  const date = toDate(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

function formatDate(key) {
  const date = toDate(key);
  const weekday = date.toLocaleDateString('ko-KR', { weekday: 'short' });
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${weekday})`;
}

// 오늘 아직 안 썼어도 어제까지 이어졌으면 연속 기록으로 센다.
function countStreak(dates) {
  let day = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  for (; dates.has(day); day = addDays(day, -1)) streak++;
  return streak;
}

// 같은 책인지 비교할 때 쓴다. 띄어쓰기와 대소문자 차이는 무시한다.
// 한글을 자모로 풀어(NFD) '어리'까지만 입력해도 '어린 왕자'와 맞게 한다.
const toBookKey = (title) => title.normalize('NFD').replace(/\s+/g, '').toLowerCase();

const isFinished = (title) => finishedTitles.some((item) => toBookKey(item) === toBookKey(title));

async function setFinished(title, finished) {
  if (isFinished(title) === finished) return;
  const others = finishedTitles.filter((item) => toBookKey(item) !== toBookKey(title));
  finishedTitles = await api.saveFinished(finished ? [...others, title] : others);
}

// 같은 책을 여러 번 기록해도 한 권으로 센다.
const countBooks = () => new Set(reports.map(({ title }) => toBookKey(title))).size;

function renderSummary(dates) {
  const strong = (text) => Object.assign(document.createElement('strong'), { textContent: text });
  const streak = countStreak(dates);
  $('summary').replaceChildren('지금까지 ', strong(`${countBooks()}권`), ...(streak ? [' · ', strong(`${streak}일`), ' 연속'] : []));
}

function renderGrass(lengths) {
  const weeks = Math.min(MAX_WEEKS, Math.max(1, Math.floor(($('grass').clientWidth + 3) / COLUMN_WIDTH)));
  const first = addDays(today, -toDate(today).getDay() - (weeks - 1) * 7);
  const firstYear = toDate(first).getFullYear();
  const lastYear = toDate(today).getFullYear();
  $('years').textContent = firstYear === lastYear ? `${lastYear}년` : `${firstYear}–${lastYear}년`;
  const cells = [];
  const months = [];
  let lastLabel = -Infinity;
  for (let key = first, index = 0; key <= today; key = addDays(key, 1), index++) {
    const length = lengths.get(key) ?? 0;
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.dataset.date = key;
    cell.dataset.level = LEVEL_LENGTHS.filter((minimum) => length >= minimum).length;
    cell.classList.toggle('today', key === today);
    cell.classList.toggle('selected', key === selected);
    cell.tabIndex = key === selected ? 0 : -1;
    cell.title = `${formatDate(key)} · ${length ? `${length}자` : '기록 없음'}`;
    cell.setAttribute('aria-label', cell.title);
    cells.push(cell);

    const column = Math.floor(index / 7);
    if ((index === 0 || toDate(key).getDate() === 1) && column < weeks - 1) {
      // 첫 칸의 달 이름이 바로 다음 달 이름과 겹치면 다음 달만 남긴다.
      if (column - lastLabel < MONTH_LABEL_COLUMNS) months.pop();
      const label = document.createElement('span');
      label.textContent = `${toDate(key).getMonth() + 1}월`;
      label.style.left = `${column * COLUMN_WIDTH}px`;
      months.push(label);
      lastLabel = column;
    }
  }
  $('cells').replaceChildren(...cells);
  $('months').replaceChildren(...months);
}

function renderDay() {
  $('write').hidden = selected !== today;
  $('day-title').textContent = selected === today ? `오늘, ${formatDate(selected)}` : formatDate(selected);
  const items = reports.filter((report) => report.date === selected).map((report) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: report.pages ? `${report.title} · ${report.pages}쪽` : report.title });
    button.addEventListener('click', () => openEditor(report));
    const item = document.createElement('li');
    item.append(button);
    return item;
  });
  if (!items.length) {
    items.push(Object.assign(document.createElement('li'), { className: 'empty', textContent: selected === today ? '아직 쓴 독후감이 없어요.' : '이날 쓴 독후감이 없어요.' }));
  }
  $('day-list').replaceChildren(...items);
}

function render() {
  const lengths = new Map();
  for (const { date, body } of reports) lengths.set(date, (lengths.get(date) ?? 0) + body.length);
  renderSummary(new Set(lengths.keys()));
  renderGrass(lengths);
  renderDay();
}

function select(key) {
  if (key > today) return;
  selected = key;
  render();
}

// 쓰던 글은 저장하기 전에 나가거나 앱이 꺼져도 남도록 따로 보관한다.
// 새 글의 초안은 날짜와 묶지 않아 자정이 지나도 이어서 쓸 수 있다.
const draftKey = () => `draft:${editing.id ?? 'new'}`;

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey()));
  } catch {
    return null;
  }
}

function showLength() {
  $('length').textContent = `${$('body').value.trim().length}자`;
}

// 입력한 글자로 시작하는 책을 먼저, 그다음 중간에 들어 있는 책을 최근에 쓴 순서로 찾는다. 다 읽은 책은 뺀다.
function findSuggestions(input) {
  const typed = toBookKey(input);
  if (!typed) return [];
  const titles = new Map();
  for (const { title } of [...reports].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = toBookKey(title);
    if (key.includes(typed) && !titles.has(key) && !isFinished(title)) titles.set(key, title);
  }
  // 이미 다 입력한 제목은 추천할 필요가 없다.
  if (titles.get(typed) === input.trim()) titles.delete(typed);
  const startsFirst = ([a], [b]) => b.startsWith(typed) - a.startsWith(typed);
  return [...titles].sort(startsFirst).slice(0, MAX_SUGGESTIONS).map(([, title]) => title);
}

function highlight(index) {
  const items = [...$('suggestions').children];
  highlighted = (index + items.length) % items.length;
  items.forEach((item, position) => item.setAttribute('aria-selected', position === highlighted));
  $('book').setAttribute('aria-activedescendant', items[highlighted].id);
}

function closeSuggestions() {
  $('suggestions').hidden = true;
  $('book').setAttribute('aria-expanded', false);
  $('book').removeAttribute('aria-activedescendant');
}

function showSuggestions() {
  const titles = findSuggestions($('book').value);
  if (!titles.length) return closeSuggestions();
  $('suggestions').replaceChildren(...titles.map((title, index) => {
    const item = Object.assign(document.createElement('li'), { id: `suggestion-${index}`, textContent: title, title });
    item.setAttribute('role', 'option');
    return item;
  }));
  $('suggestions').hidden = false;
  $('book').setAttribute('aria-expanded', true);
  highlight(0);
}

function acceptSuggestion(title) {
  $('book').value = title;
  $('book').dispatchEvent(new Event('input', { bubbles: true })); // 초안에도 저장한다.
  closeSuggestions();
  $('pages').focus();
}

function disarmRemove() {
  removeArmed = false;
  $('remove').textContent = '삭제';
}

function openEditor(report) {
  editing = { id: report.id, date: report.date };
  const readOnly = report.date !== today;
  const { title = '', pages = '', body = '', finished } = (readOnly ? null : readDraft()) ?? report;
  finishedTouched = finished !== undefined;
  $('finished').checked = finished ?? isFinished(title);
  $('book').value = title;
  $('pages').value = pages;
  $('body').value = body;
  $('editor-date').textContent = formatDate(report.date);
  $('error').textContent = '';
  closeSuggestions();
  $('book').readOnly = readOnly;
  $('pages').readOnly = readOnly;
  $('pages').hidden = readOnly && !pages;
  $('body').readOnly = readOnly;
  $('save').hidden = readOnly;
  $('remove').hidden = readOnly || !report.id;
  disarmRemove();
  showLength();
  $('home').hidden = true;
  $('editor').hidden = false;
  (title ? $('body') : $('book')).focus();
}

function closeEditor() {
  editing = null;
  $('editor').hidden = true;
  $('home').hidden = false;
  render();
}

async function finishEditing(action) {
  const key = draftKey();
  try {
    reports = await action();
  } catch (error) {
    $('error').textContent = `${error.message.replace(/^Error invoking remote method '.*?': (Error: )?/, '')}`;
    return;
  }
  localStorage.removeItem(key);
  today = toKey(new Date());
  selected = today;
  closeEditor();
}

$('cells').addEventListener('click', ({ target }) => {
  if (target.dataset.date) select(target.dataset.date);
});
$('cells').addEventListener('keydown', (event) => {
  if (!(event.key in ARROW_DAYS)) return;
  event.preventDefault();
  const next = addDays(selected, ARROW_DAYS[event.key]);
  if (!$('cells').querySelector(`[data-date="${next}"]`)) return;
  select(next);
  $('cells').querySelector('.selected').focus();
});
$('write').addEventListener('click', () => openEditor({ date: selected }));
$('back').addEventListener('click', closeEditor);

$('book').addEventListener('input', () => {
  showSuggestions();
  if (!finishedTouched) $('finished').checked = isFinished($('book').value);
});
$('finished').addEventListener('input', async () => {
  finishedTouched = true;
  // 지난 글에는 저장 버튼이 없으므로 누르는 즉시 반영한다.
  if (!$('body').readOnly) return;
  try {
    await setFinished($('book').value, $('finished').checked);
  } catch {
    $('error').textContent = '다 읽음 표시를 저장하지 못했어요.';
    $('finished').checked = isFinished($('book').value);
  }
});
$('book').addEventListener('blur', closeSuggestions);
$('book').addEventListener('keydown', (event) => {
  // 한글을 조합하는 중의 Enter는 글자를 확정하는 키이므로 넘긴다.
  if ($('suggestions').hidden || event.isComposing) return;
  if (event.key === 'ArrowDown') highlight(highlighted + 1);
  else if (event.key === 'ArrowUp') highlight(highlighted - 1);
  else if (event.key === 'Enter') acceptSuggestion($('suggestions').children[highlighted].textContent);
  else if (event.key === 'Escape') closeSuggestions();
  else return;
  event.preventDefault();
});
// 누르는 순간 제목 칸이 초점을 잃으면 목록이 먼저 닫히므로 막는다.
$('suggestions').addEventListener('mousedown', (event) => event.preventDefault());
$('suggestions').addEventListener('click', ({ target }) => {
  if (target.matches('li')) acceptSuggestion(target.textContent);
});

$('editor').addEventListener('input', () => {
  if ($('body').readOnly) return;
  localStorage.setItem(draftKey(), JSON.stringify({
    title: $('book').value,
    pages: $('pages').value,
    body: $('body').value,
    finished: finishedTouched ? $('finished').checked : undefined,
  }));
  $('error').textContent = '';
  disarmRemove();
  showLength();
});
$('editor').addEventListener('submit', (event) => {
  event.preventDefault();
  if ($('body').readOnly) return;
  const title = $('book').value.trim();
  const body = $('body').value.trim();
  if (!title || !body) {
    $('error').textContent = title ? '독후감을 적어 주세요.' : '책 제목을 적어 주세요.';
    (title ? $('body') : $('book')).focus();
    return;
  }
  const report = { id: editing.id, title, pages: $('pages').value, body };
  const finished = $('finished').checked;
  finishEditing(async () => {
    await setFinished(title, finished);
    return api.saveReport(report);
  });
});
$('editor').addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.key.toLowerCase() === 's') {
    event.preventDefault();
    $('editor').requestSubmit();
  }
});
$('remove').addEventListener('click', () => {
  if (!removeArmed) {
    removeArmed = true;
    $('remove').textContent = '한 번 더 누르면 삭제';
    return;
  }
  const { id } = editing;
  finishEditing(() => api.removeReport(id));
});

function showPinned(pinned) {
  $('pin').setAttribute('aria-pressed', pinned);
}
$('pin').addEventListener('click', async () => {
  showPinned(await api.setPinned($('pin').getAttribute('aria-pressed') !== 'true'));
});

// 켜 둔 채로 자정이 지나면 오늘 칸을 새로 만든다.
setInterval(() => {
  const now = toKey(new Date());
  if (now === today) return;
  if (selected === today) selected = now;
  today = now;
  if (!editing) render();
}, 30_000);

new ResizeObserver(() => { if (!editing) render(); }).observe($('grass'));

(async () => {
  [reports, finishedTitles] = await Promise.all([api.listReports(), api.listFinished(), api.getPinned().then(showPinned)]);
  render();
})();
