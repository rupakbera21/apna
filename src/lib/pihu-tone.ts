// At the live stream's 16 kHz, gently soften sharp upper consonants.
// Unity DC gain, no extra PCM samples or changes to pitch or speech timing.
export function pihuPlaybackTone() {
  let previous = 0;
  return (samples: Float32Array) => {
    for (let i = 0; i < samples.length; i++) {
      const current = samples[i];
      samples[i] = 0.86 * current + 0.14 * previous;
      previous = current;
    }
    return samples;
  };
}
