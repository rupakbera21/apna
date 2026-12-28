import { afterEach, it, vi, expect } from "vitest";
import { speakGoodbyeOnce } from "@/lib/voice-saathi-constants";
import { PIHU_LIFT } from "@/lib/pihu-tone";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("cancels a delayed goodbye without playing over the next session", async () => {
  const done = vi.fn(), play = vi.fn();
  vi.stubGlobal("Audio", class { play = play; });
  const reply = vi.fn(async () => Response.json({speaker:"aparna_hi_kyc",audioBase64:"UklGRg=="}));
  vi.stubGlobal("fetch", reply);
  const cancel = speakGoodbyeOnce("hi-IN", done);
  cancel();
  await new Promise(resolve => setTimeout(resolve, 15));
  expect(play).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
});

it("shows text without switching to a different voice when unavailable", async () => {
  vi.useFakeTimers();
  const done = vi.fn(), play = vi.fn();
  vi.stubGlobal("Audio", class { play = play; });
  vi.stubGlobal("fetch", async () => Response.json({speaker:"other", audioBase64:"UklGRg=="}));
  speakGoodbyeOnce("hi-IN", done);
  await vi.advanceTimersByTimeAsync(5000);
  expect(play).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledOnce();
});

it("plays one fixed Pihu clip per exit with the same lift and reuses it", async () => {
  const done = vi.fn(), play = vi.fn();
  vi.stubGlobal("Audio", class {
    preservesPitch = true;
    playbackRate = 1;
    onended?: () => void;
    pause() {}
    removeAttribute() {}
    async play() {
      play(this.playbackRate, this.preservesPitch);
      this.onended?.();
    }
  });
  const reply = vi.fn(async () => Response.json({speaker:"aparna_hi_kyc",audioBase64:"UklGRg=="}));
  vi.stubGlobal("fetch", reply);
  speakGoodbyeOnce("en-IN", done);
  await vi.waitFor(() => expect(done).toHaveBeenCalledOnce());
  speakGoodbyeOnce("en-IN", done);
  expect(reply).toHaveBeenCalledOnce();
  expect(play).toHaveBeenCalledWith(PIHU_LIFT, false);
  expect(done).toHaveBeenCalledTimes(2);
});
