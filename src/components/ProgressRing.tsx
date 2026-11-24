import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

type ProgressRingProps = {
  /** Progress from 0 to 1; values outside are clamped. */
  progress: number;
  /** Outer diameter in px. */
  size?: number;
  strokeWidth?: number;
  /** Shown in the middle of the ring. */
  children?: ReactNode;
  accessibilityLabel?: string;
  accessibilityValue?: { min: number; max: number; now: number };
};

/**
 * Rotation of the right and left half ring, in degrees, for a progress from
 * 0 to 1 (clamped). The right half fills first, then the left.
 */
export function ringRotations(progress: number): { right: number; left: number } {
  const clamped = Math.min(1, Math.max(0, progress));
  return {
    right: Math.min(clamped, 0.5) * 360,
    left: Math.max(clamped - 0.5, 0) * 360,
  };
}

/**
 * A circular progress indicator that fills clockwise from the top. Built from
 * two clipped half rings, so it needs no SVG library. It has no animation of
 * its own, so reduced motion needs no special handling.
 */
export function ProgressRing({
  progress,
  size = 192,
  strokeWidth = 12,
  children,
  accessibilityLabel,
  accessibilityValue,
}: ProgressRingProps) {
  // Each half fills by rotating a half ring through its clipped side.
  const { right: rightDegrees, left: leftDegrees } = ringRotations(progress);
  const half = size / 2;
  const ring = {
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: strokeWidth,
  };

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      style={{ width: size, height: size }}
    >
      <View style={[StyleSheet.absoluteFill, ring, styles.track]} />
      {/* Right half: a left half ring rotated clockwise into view. */}
      <View style={[styles.clip, { left: half, width: half, height: size }]}>
        <View style={{ position: 'absolute', left: -half, width: size, height: size }}>
          <View
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ rotate: `${rightDegrees}deg` }] },
              rightDegrees === 0 && styles.hidden,
            ]}
          >
            <View style={[styles.clip, { width: half, height: size }]}>
              <View style={[ring, styles.progress]} />
            </View>
          </View>
        </View>
      </View>
      {/* Left half: a right half ring rotated clockwise into view. */}
      <View style={[styles.clip, { left: 0, width: half, height: size }]}>
        <View
          style={[
            StyleSheet.absoluteFill,
            { width: size, height: size, transform: [{ rotate: `${leftDegrees}deg` }] },
            leftDegrees === 0 && styles.hidden,
          ]}
        >
          <View style={[styles.clip, { left: half, width: half, height: size }]}>
            <View style={[ring, styles.progress, { marginLeft: -half }]} />
          </View>
        </View>
      </View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderColor: colors.track,
  },
  progress: {
    borderColor: colors.primary,
  },
  clip: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  hidden: {
    opacity: 0,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
