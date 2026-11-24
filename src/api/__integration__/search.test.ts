import { searchRecordings } from '../recordings';
import { demoRecordingId } from './demo';

describe('searchRecordings against the local database', () => {
  it('finds a demo song by its title', async () => {
    const results = await searchRecordings('Walzer im Morgenlicht');

    expect(results[0]).toEqual({
      id: demoRecordingId(1),
      isrc: 'DEDEM2600001',
      title: 'Demo: Walzer im Morgenlicht',
      artist: 'Demo: Salonorchester Abendrot',
      versionLabel: null,
      durationMs: 192000,
    });
  });

  it('finds a song without ISRC by its artist despite a typo', async () => {
    const results = await searchRecordings('Hauskapele Sonnenschein');

    expect(results.map((r) => r.id)).toContain(demoRecordingId(20));
  });
});
