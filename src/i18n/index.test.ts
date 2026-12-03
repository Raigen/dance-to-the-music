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

describe('start language', () => {
  // jest.setup.ts switches the shared instance to German, so load a fresh copy
  // of the module with a mocked device language.
  function startLanguageFor(languageCode: string) {
    let language: string | undefined;
    jest.isolateModules(() => {
      jest.doMock('expo-localization', () => ({ getLocales: () => [{ languageCode }] }));
      language = jest.requireActual<typeof import('.')>('.').default.language;
    });
    jest.dontMock('expo-localization');
    return language;
  }

  it.each([
    ['en', 'en'],
    ['de', 'de'],
    ['fr', 'de'],
  ])('starts in %p on a %p device', (deviceLanguage, expected) => {
    expect(startLanguageFor(deviceLanguage)).toBe(expected);
  });
});
