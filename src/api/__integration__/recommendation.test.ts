import { getDanceScores, getTempoSummary, recommend } from '../recommendation';
import { demoRecordingId } from './demo';

/** What the result screen shows for a recording: the same steps as `useRecommendation`. */
async function loadRecommendation(nn: number) {
  const id = demoRecordingId(nn);
  const [scores, tempo] = await Promise.all([getDanceScores(id), getTempoSummary(id)]);
  return { scores, tempo, recommendation: recommend(scores, tempo) };
}

describe('recommendation for the demo scenarios', () => {
  it.each([
    [1, 'slow-waltz'],
    [2, 'viennese-waltz'],
    [3, 'cha-cha'],
    [4, 'jive'],
    [5, 'discofox'],
  ])('A: recording %i recommends the verified dance %s', async (nn, slug) => {
    const { scores, recommendation } = await loadRecommendation(nn);

    expect(scores.filter((s) => s.verified).map((s) => s.slug)).toEqual([slug]);
    expect(recommendation.source).toBe('database');
    expect(recommendation.candidates[0].slug).toBe(slug);
  });

  it.each([6, 7])(
    'B: recording %i combines votes and tempo, with both voted dances on top',
    async (nn) => {
      const { scores, tempo, recommendation } = await loadRecommendation(nn);

      expect(scores.some((s) => s.verified)).toBe(false);
      expect(tempo).not.toBeNull();
      expect(recommendation.source).toBe('combined');
      expect(recommendation.candidates.slice(0, 2).map((c) => c.slug)).toEqual([
        'cha-cha',
        'discofox',
      ]);
    },
  );

  it.each([
    [8, 88.5, 'slow-waltz'],
    [9, 120, 'cha-cha'],
  ])(
    'C: recording %i ignores the octave error (median %f BPM) and recommends %s',
    async (nn, medianBpm, slug) => {
      const { scores, tempo, recommendation } = await loadRecommendation(nn);

      expect(scores).toEqual([]);
      expect(tempo?.measurementCount).toBe(4);
      expect(tempo?.medianBpm).toBe(medianBpm);
      expect(recommendation.source).toBe('measurement');
      expect(recommendation.candidates.map((c) => c.slug)).toContain(slug);
    },
  );
});
