import { isUncertain, LOW_CONFIDENCE } from './quality';

describe('isUncertain', () => {
  it('flags a confidence below the threshold', () => {
    expect(isUncertain({ confidence: LOW_CONFIDENCE - 0.01 })).toBe(true);
  });

  it('accepts a confidence exactly at the threshold', () => {
    expect(isUncertain({ confidence: LOW_CONFIDENCE })).toBe(false);
  });

  it('accepts a confidence above the threshold', () => {
    expect(isUncertain({ confidence: LOW_CONFIDENCE + 0.01 })).toBe(false);
  });
});
