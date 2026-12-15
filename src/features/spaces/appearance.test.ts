import {
  BACKGROUND_COLORS,
  backgroundPhotoPath,
  isHexColor,
  readableTextColor,
  resolveBackground,
  targetPhotoWidth,
} from './appearance';

test('text is dark on light colors and light on dark ones', () => {
  expect(readableTextColor('#FFFFFF')).toBe('#000000');
  expect(readableTextColor('#000000')).toBe('#FFFFFF');
  expect(readableTextColor('#F6E7C1')).toBe('#000000');
  expect(readableTextColor('#1E2A44')).toBe('#FFFFFF');
});

test('every palette color is a valid hex and gets a readable text color', () => {
  for (const color of BACKGROUND_COLORS) {
    expect(isHexColor(color)).toBe(true);
    expect(['#000000', '#FFFFFF']).toContain(readableTextColor(color));
  }
});

test('isHexColor matches the database check', () => {
  expect(isHexColor('#a1B2c3')).toBe(true);
  expect(isHexColor('#abc')).toBe(false);
  expect(isHexColor('red')).toBe(false);
});

test('a photo wins over a color; junk colors are ignored', () => {
  expect(resolveBackground('#FFFFFF', 'a/1.jpg')).toEqual({
    kind: 'photo',
    path: 'a/1.jpg',
    text: '#FFFFFF',
  });
  expect(resolveBackground('#000000', null)).toEqual({
    kind: 'color',
    color: '#000000',
    text: '#FFFFFF',
  });
  expect(resolveBackground('nope', null)).toEqual({ kind: 'none' });
  expect(resolveBackground(null, null)).toEqual({ kind: 'none' });
});

test('photo path starts with the space id folder the storage policy checks', () => {
  expect(backgroundPhotoPath('abc', 42)).toBe('abc/42.jpg');
});

test('photos are shrunk to the max width but never enlarged', () => {
  expect(targetPhotoWidth(4000)).toBe(1080);
  expect(targetPhotoWidth(600)).toBe(600);
});
