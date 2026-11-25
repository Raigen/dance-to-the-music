import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/api/keys';

describe('queryKeys', () => {
  it('returns equal keys for equal arguments', () => {
    expect(queryKeys.recordings.search('cha')).toEqual(queryKeys.recordings.search('cha'));
    expect(queryKeys.recordings.byId('r1')).toEqual(queryKeys.recordings.byId('r1'));
    expect(queryKeys.recordings.scores('r1')).toEqual(queryKeys.recordings.scores('r1'));
    expect(queryKeys.recordings.tempo('r1')).toEqual(queryKeys.recordings.tempo('r1'));
  });

  it('returns distinct keys for every factory and argument', () => {
    const keys = [
      queryKeys.recordings.searches(),
      queryKeys.recordings.search('r1'),
      queryKeys.recordings.search('r2'),
      queryKeys.recordings.byId('r1'),
      queryKeys.recordings.byId('r2'),
      queryKeys.recordings.scores('r1'),
      queryKeys.recordings.scores('r2'),
      queryKeys.recordings.tempo('r1'),
      queryKeys.recordings.tempo('r2'),
      queryKeys.recordings.ownVotes('r1'),
      queryKeys.recordings.ownVotes('r2'),
      queryKeys.dances.all,
      queryKeys.session,
    ];
    const serialized = keys.map((key) => JSON.stringify(key));

    expect(new Set(serialized).size).toBe(keys.length);
  });

  it('invalidating a recording also invalidates its scores, tempo and own votes, but not other recordings', async () => {
    // gcTime: Infinity keeps the cache from scheduling garbage-collection timers.
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const keys = [
      queryKeys.recordings.byId('r1'),
      queryKeys.recordings.scores('r1'),
      queryKeys.recordings.tempo('r1'),
      queryKeys.recordings.ownVotes('r1'),
      queryKeys.recordings.byId('r2'),
      queryKeys.recordings.search('r1'),
    ];
    keys.forEach((key) => client.setQueryData(key, 'data'));

    await client.invalidateQueries({ queryKey: queryKeys.recordings.byId('r1') });

    const invalidated = keys.map((key) => client.getQueryState(key)?.isInvalidated);
    expect(invalidated).toEqual([true, true, true, true, false, false]);
  });
});
