import { formatBpm, parseMeasurementParams } from './measurement';

describe('parseMeasurementParams', () => {
  it('reads BPM and meter', () => {
    expect(parseMeasurementParams('126', 'duple')).toEqual({ bpm: 126, meter: 'duple' });
    expect(parseMeasurementParams('84.25', 'triple')).toEqual({ bpm: 84.3, meter: 'triple' });
  });

  it.each([['unknown'], [undefined], ['waltz']])('treats meter %p as undetermined', (meter) => {
    expect(parseMeasurementParams('126', meter)).toEqual({ bpm: 126, meter: null });
  });

  it.each([[undefined], [''], [' '], ['abc'], ['Infinity'], ['39.9'], ['260.1']])(
    'returns null for BPM %p',
    (bpm) => {
      expect(parseMeasurementParams(bpm, 'duple')).toBeNull();
    },
  );
});

describe('formatBpm', () => {
  it('uses a decimal comma and one decimal place', () => {
    expect(formatBpm(126)).toBe('126');
    expect(formatBpm(126.54)).toBe('126,5');
  });
});
