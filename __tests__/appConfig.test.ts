import appJson from '../app.json';

const { expo } = appJson;

describe('microphone permission', () => {
  it('gives iOS a usage description', () => {
    expect(expo.ios.infoPlist.NSMicrophoneUsageDescription.trim()).not.toBe('');
  });

  it('requests RECORD_AUDIO on Android', () => {
    expect(expo.android.permissions).toContain('android.permission.RECORD_AUDIO');
  });
});
