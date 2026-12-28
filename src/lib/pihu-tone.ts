// At the live stream's 16 kHz, gently soften sharp upper consonants.
// Unity DC gain, no extra PCM samples or changes to pitch or speech timing.
export function pihuPlaybackTone() {
  let previous = 0, lastFirst = 0;
  return (samples: Float32Array) => {
    for (let i = 0; i < samples.length; i++) {
      const current = samples[i];
      samples[i] = 0.90 * current + 0.10 * previous;
      // A second light smoothing pass rounds sibilants across packet boundaries.
      const first = samples[i];
      samples[i] = 0.90 * first + 0.10 * lastFirst;
      lastFirst = first;
      previous = current;
    }
    return samples;
  };
}

// About one semitone up, shared by the live PCM timeline and Pihu clips.
export const PIHU_LIFT = 1.06;
export function tunePihuClip(audio: HTMLAudioElement) {
  audio.preservesPitch = false;
  audio.defaultPlaybackRate = PIHU_LIFT;
  audio.playbackRate = PIHU_LIFT;
}
