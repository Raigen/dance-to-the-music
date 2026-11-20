jest.mock('expo-router', () => {
  const actual = jest.requireActual<typeof import('expo-router')>('expo-router');
  const Stack = Object.assign(() => null, { Screen: () => null });
  return { ...actual, Stack };
});
