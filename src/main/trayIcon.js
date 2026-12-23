// 잔디 모양 트레이 아이콘을 그린다. 이미지 파일 없이 32x32 픽셀을 직접 채운다.
const { nativeImage } = require('electron');

const SIZE = 32;
const TILE = 9;
const STEP = 11;
const GREENS = [[155, 200, 80], [95, 165, 60], [40, 110, 45]];
const PATTERN = [0, 1, 2, 1, 2, 0, 2, 0, 1];

function create() {
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  PATTERN.forEach((green, index) => {
    const left = (index % 3) * STEP;
    const top = Math.floor(index / 3) * STEP;
    const [r, g, b] = GREENS[green];
    for (let y = top; y < top + TILE; y++) {
      for (let x = left; x < left + TILE; x++) pixels.set([b, g, r, 255], (y * SIZE + x) * 4);
    }
  });
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE, scaleFactor: 2 });
}

module.exports = { create };
