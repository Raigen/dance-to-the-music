import { resolveLanguage } from '.';

describe('resolveLanguage', () => {
  it.each([
    ['de', 'de'],
    ['en', 'en'],
    ['fr', 'de'],
    [null, 'de'],
    [undefined, 'de'],
  ])('maps device language %p to %p', (deviceLanguage, expected) => {
    expect(resolveLanguage(deviceLanguage)).toBe(expected);
  });
});
