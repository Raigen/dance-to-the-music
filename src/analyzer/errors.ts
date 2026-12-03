/**
 * The analyzer heard something, but no usable beat: silence, speech or noise.
 * Thrown instead of inventing a BPM.
 */
export class NoMusicError extends Error {
  constructor(message = 'No music with a usable beat was detected.') {
    super(message);
    this.name = 'NoMusicError';
  }
}

/** The user denied access to the microphone, so the analyzer cannot listen. */
export class MicrophonePermissionError extends Error {
  constructor(message = 'Microphone access was denied.') {
    super(message);
    this.name = 'MicrophonePermissionError';
  }
}
