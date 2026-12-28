import { expect, it } from "vitest";
import { pihuPlaybackTone } from "@/lib/pihu-tone";
import { narrationPlayback, resolveVoiceProfile } from "@/lib/voice-profiles";

it("softens high frequencies across packet boundaries without changing pitch or duration", () => {
  const tone = pihuPlaybackTone();
  const first = tone(Float32Array.of(1,1,1));
  expect(first).toHaveLength(3);
  expect(first[2]).toBe(1);
  expect(tone(Float32Array.of(-1))[0]).toBeCloseTo(-0.62);
  expect(pihuPlaybackTone()(Float32Array.of(0))[0]).toBe(0);
});
it.each(["hi-IN","en-IN"] as const)("uses a separate guide voice in %s",languageCode=>{
  const profile=resolveVoiceProfile({actorId:"pihu",languageCode});
  expect(profile.actorId).toBe("pihu");
  expect(profile.usedFallbackProfile).toBe(false);
  expect(profile.speakerId).not.toBe(resolveVoiceProfile({actorId:"family-radio",languageCode}).speakerId);
});

it.each(["sharma", "iyer", "chatterjee"] as const)("scopes elder pitch to Sharma Dadi in %s", voiceFamily => {
  const profile = resolveVoiceProfile({ actorId: "dadi", voiceFamily, languageCode: "hi-IN" });
  expect(narrationPlayback(profile.pace, profile)).toEqual(voiceFamily === "sharma"
    ? { playbackRate: 0.972, preservesPitch: false }
    : { playbackRate: 1, preservesPitch: true });
  expect(narrationPlayback(1.05, profile).preservesPitch).toBe(true);
});

it.each(["en-IN", "hi-IN", "bn-IN", "ta-IN"] as const)("keeps Aparna KYC for Pihu in %s", languageCode => {
  expect(resolveVoiceProfile({ actorId:"pihu", languageCode }).speakerId).toBe("aparna_hi_kyc");
});
