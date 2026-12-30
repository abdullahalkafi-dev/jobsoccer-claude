import { describe, expect, it } from "vitest";
import { buildPreviewArgs, trimVtt } from "./video.preview";

const vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nHello\n\n00:00:59.500 --> 00:01:03.000\nStill inside\n\n00:01:00.000 --> 00:01:05.000\nSecond minute\n\n00:05:00.000 --> 00:05:05.000\nSecret later words\n";

describe("video preview", () => {
  it("cuts the clip to 60 seconds and drops the file's metadata", () => {
    const args = buildPreviewArgs("in.mov", "out.mp4");
    expect(args[args.indexOf("-t") + 1]).toBe("60");
    expect(args).toContain("-map_metadata");
    expect(args.at(-1)).toBe("out.mp4");
  });

  it("keeps only the captions of the first minute", () => {
    const cut = trimVtt(vtt);
    expect(cut.startsWith("WEBVTT")).toBe(true);
    expect(cut).toContain("Still inside");
    expect(cut).not.toMatch(/Second minute|Secret later words/);
  });
});
