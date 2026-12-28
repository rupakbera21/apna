import { expect, it } from "vitest";
import { pihuPlaybackTone } from "@/lib/pihu-tone";
import { resolveVoiceProfile } from "@/lib/voice-profiles";

it("softens high frequencies across packet boundaries without changing pitch or duration", () => {
  const tone = pihuPlaybackTone();
  const first = tone(Float32Array.of(1,1,1));
  expect(first).toHaveLength(3);
  expect(first[2]).toBe(1);
  expect(tone(Float32Array.of(-1))[0]).toBeCloseTo(-0.72);
  expect(pihuPlaybackTone()(Float32Array.of(0))[0]).toBe(0);
});
it.each(["hi-IN","en-IN"] as const)("uses a separate guide voice in %s",languageCode=>{
  const profile=resolveVoiceProfile({actorId:"pihu",languageCode});
  expect(profile.actorId).toBe("pihu");
  expect(profile.usedFallbackProfile).toBe(false);
  expect(profile.speakerId).not.toBe(resolveVoiceProfile({actorId:"family-radio",languageCode}).speakerId);
});
