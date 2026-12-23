// 위젯의 소유자를 Windows 바탕화면으로 지정해, 바탕화면 보기(Win+D)를 눌러도 남아 있게 한다.
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const FindWindowW = user32.func('intptr_t __stdcall FindWindowW(str16 className, str16 title)');
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)');
const GWLP_HWNDPARENT = -8;

function attach(browserWindow) {
  const desktop = FindWindowW('Progman', null);
  if (desktop) SetWindowLongPtrW(browserWindow.getNativeWindowHandle().readUInt32LE(0), GWLP_HWNDPARENT, desktop);
}

module.exports = { attach };
