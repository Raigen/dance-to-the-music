import { useMutationState } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useDances } from '@/api/dances';
import {
  AlreadyVotedError,
  useOwnVotes,
  useRemoveVote,
  useSubmitVote,
  type VoteInput,
} from '@/api/feedback';
import { queryKeys } from '@/api/keys';
import { DANCES, type Dance } from '@/domain/dances';
import type { DbDanceScore } from '@/domain/mergeRecommendation';

import { Banner } from './Banner';
import { Button } from './Button';
import { toDanceSections } from './danceSections';
import { colors, fontSizes, radius, spacing } from './theme';

type DanceFeedbackProps = {
  recordingId: string;
  /** Slugs of the recommended dances, one row each, in this order. */
  candidates: readonly string[];
  /** The recording's vote tally, for the vote counts. */
  scores: readonly DbDanceScore[];
};

const OWN_VOTE = 'Deine Stimme';
const VOTE_FAILED = 'Deine Stimme konnte nicht gespeichert werden. Bitte versuche es noch einmal.';
const REMOVE_FAILED =
  'Deine Stimme konnte nicht zurückgenommen werden. Bitte versuche es noch einmal.';

/** "Deine Stimme · 6 Stimmen", "1 Stimme" or "Noch keine Stimme". */
function voteLine(votes: number, own: boolean): string {
  const count =
    votes === 0 ? 'Noch keine Stimme' : `${votes} ${votes === 1 ? 'Stimme' : 'Stimmen'}`;
  return own ? `${OWN_VOTE} · ${count}` : count;
}

/** The slugs of the dances with a vote write in flight for this recording. */
function usePendingVotes(recordingId: string): Set<string> {
  const pending = useMutationState({
    filters: { mutationKey: queryKeys.mutations.votes, status: 'pending' },
    select: (mutation) => mutation.state.variables as VoteInput | undefined,
  });
  return new Set(
    pending
      .filter((vote) => vote?.recordingId === recordingId)
      .map((vote) => vote?.danceSlug ?? ''),
  );
}

type CandidateRowProps = {
  name: string;
  votes: number;
  own: boolean;
  disabled: boolean;
  onToggle: () => void;
};

function CandidateRow({ name, votes, own, disabled, onToggle }: CandidateRowProps) {
  return (
    <View style={[styles.row, own && styles.rowOwn]}>
      <View style={styles.rowText}>
        <Text style={styles.name}>{name}</Text>
        <Text style={[styles.votes, own && styles.votesOwn]}>{voteLine(votes, own)}</Text>
      </View>
      <Pressable
        accessibilityRole="togglebutton"
        accessibilityLabel={`${name} passt`}
        accessibilityState={{ checked: own, disabled }}
        disabled={disabled}
        onPress={onToggle}
        style={styles.toggleTarget}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.toggle,
              own && styles.toggleOwn,
              disabled && styles.toggleDisabled,
              pressed && styles.togglePressed,
            ]}
          >
            {/* The emoji cannot take the theme colour; the filled circle shows the state. */}
            <Text style={styles.thumb}>👍</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

type DancePickerProps = {
  visible: boolean;
  dances: readonly Dance[];
  ownVotes: ReadonlySet<string>;
  onChoose: (slug: string) => void;
  onClose: () => void;
};

function DancePicker({ visible, dances, ownVotes, onChoose, onClose }: DancePickerProps) {
  const sections = useMemo(() => toDanceSections(dances), [dances]);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            Welcher Tanz passt?
          </Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
            <Text style={styles.closeLabel}>Schließen</Text>
          </Pressable>
        </View>
        <SectionList
          sections={sections}
          keyExtractor={(dance) => dance.slug}
          stickySectionHeadersEnabled
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionHeader} accessibilityRole="header">
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => {
            const own = ownVotes.has(item.slug);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={own ? `${item.nameDe}, ${OWN_VOTE}` : item.nameDe}
                onPress={() => onChoose(item.slug)}
                style={({ pressed }) => [styles.pickerRow, pressed && styles.pickerRowPressed]}
              >
                <Text style={[styles.pickerName, own && styles.pickerNameOwn]}>{item.nameDe}</Text>
                {own && <Text style={styles.pickerOwn}>{`✓ ${OWN_VOTE}`}</Text>}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

/**
 * "Passt das?": lets the user vote for the recommended dances (thumbs up),
 * withdraw their votes, and vote for any other dance through a picker.
 * Changes show right away and are rolled back with a notice when saving fails.
 */
export function DanceFeedback({ recordingId, candidates, scores }: DanceFeedbackProps) {
  const ownVotesQuery = useOwnVotes(recordingId);
  const submitVote = useSubmitVote();
  const removeVote = useRemoveVote();
  const pending = usePendingVotes(recordingId);
  const { data: loadedDances } = useDances();
  const dances = loadedDances ?? DANCES;
  const [notice, setNotice] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const ownVotes = new Set(ownVotesQuery.data ?? []);
  const names = new Map(dances.map((dance) => [dance.slug, dance.nameDe]));
  const votes = new Map(scores.map((score) => [score.slug, score.votes]));

  function report(message: string) {
    setNotice(message);
    // iOS has no live regions (docs/designs/README.md, shared rules).
    AccessibilityInfo.announceForAccessibility(message);
  }

  function vote(danceSlug: string) {
    setNotice(null);
    submitVote.mutateAsync({ recordingId, danceSlug }).catch((error: unknown) => {
      report(error instanceof AlreadyVotedError ? error.message : VOTE_FAILED);
    });
  }

  function withdraw(danceSlug: string) {
    setNotice(null);
    removeVote.mutateAsync({ recordingId, danceSlug }).catch(() => report(REMOVE_FAILED));
  }

  function choose(danceSlug: string) {
    setPickerOpen(false);
    if (!ownVotes.has(danceSlug) && !pending.has(danceSlug)) vote(danceSlug);
  }

  // Until the own votes are known, a tap could not tell voting from withdrawing.
  const ownVotesKnown = ownVotesQuery.data !== undefined || ownVotesQuery.isError;

  return (
    <View style={styles.container}>
      {candidates.length > 0 && (
        <>
          <View style={styles.heading}>
            <Text style={styles.title} accessibilityRole="header">
              Passt das?
            </Text>
            <Text style={styles.hint}>Tippe auf den Daumen, wenn der Tanz passt.</Text>
          </View>
          <View style={styles.rows}>
            {candidates.map((slug) => {
              const own = ownVotes.has(slug);
              return (
                <CandidateRow
                  key={slug}
                  name={names.get(slug) ?? slug}
                  votes={votes.get(slug) ?? 0}
                  own={own}
                  disabled={!ownVotesKnown || pending.has(slug)}
                  onToggle={() => (own ? withdraw(slug) : vote(slug))}
                />
              );
            })}
          </View>
        </>
      )}
      <Button
        variant="secondary"
        label={candidates.length > 0 ? 'Anderer Tanz …' : 'Tanz auswählen …'}
        disabled={!ownVotesKnown}
        onPress={() => setPickerOpen(true)}
      />
      {notice && <Banner tone="error" message={notice} />}
      <DancePicker
        visible={pickerOpen}
        dances={dances}
        ownVotes={ownVotes}
        onChoose={choose}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  heading: {
    gap: spacing.xs,
  },
  title: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.text,
  },
  hint: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingLeft: spacing.sm + spacing.xs,
    paddingRight: spacing.xs,
    borderRadius: radius.md,
  },
  rowOwn: {
    backgroundColor: colors.surface,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.text,
  },
  votes: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  votesOwn: {
    color: colors.primary,
    fontWeight: '600',
  },
  toggleTarget: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    // The 44 px circle has no size token yet (docs/designs/README.md).
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOwn: {
    backgroundColor: colors.primary,
  },
  toggleDisabled: {
    opacity: 0.5,
  },
  togglePressed: {
    opacity: 0.85,
  },
  thumb: {
    fontSize: fontSizes.lg,
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
  },
  sheetTitle: {
    flex: 1,
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.text,
  },
  close: {
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  closeLabel: {
    fontSize: fontSizes.md,
    fontWeight: '500',
    color: colors.primary,
  },
  sectionHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    // Section labels have no font size token yet (docs/designs/README.md).
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  pickerRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.track,
  },
  pickerRowPressed: {
    backgroundColor: colors.surface,
  },
  pickerName: {
    flex: 1,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  pickerNameOwn: {
    fontWeight: '600',
  },
  pickerOwn: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.primary,
  },
});
