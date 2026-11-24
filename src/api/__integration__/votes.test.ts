import { AlreadyVotedError, removeVote, submitVote } from '../feedback';
import { getDanceScores } from '../recommendation';
import { demoRecordingId } from './demo';

describe('votes against the local database', () => {
  it('writes a vote and deletes it again', async () => {
    // Scenario F: a recording nobody has voted on yet.
    const vote = { recordingId: demoRecordingId(16), danceSlug: 'rumba' };

    await submitVote(vote);
    expect(await getDanceScores(vote.recordingId)).toEqual([
      { slug: 'rumba', votes: 1, share: 1, verified: false },
    ]);
    await expect(submitVote(vote)).rejects.toBeInstanceOf(AlreadyVotedError);

    await removeVote(vote);
    expect(await getDanceScores(vote.recordingId)).toEqual([]);
  });

  it("cannot delete someone else's vote", async () => {
    // Scenario A: four demo users voted Slow Waltz, this user did not.
    const vote = { recordingId: demoRecordingId(1), danceSlug: 'slow-waltz' };
    const before = await getDanceScores(vote.recordingId);
    expect(before).toContainEqual(expect.objectContaining({ slug: 'slow-waltz', votes: 4 }));

    // Row Level Security hides the other users' rows from the delete, so it
    // succeeds without removing anything.
    await removeVote(vote);

    expect(await getDanceScores(vote.recordingId)).toEqual(before);
  });
});
