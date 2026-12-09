import { describe, expect, test } from "bun:test";
import { isSupportedCacheTag } from "../src/lib/cache-revalidate";
import { contestTag } from "../src/lib/cache-tags";
import {
  contestDisplayName,
  problemSearchTitle,
  problemSocialDescription,
} from "../src/lib/problem-social";
import { serializeJsonLd } from "../src/lib/structured-data";

describe("search titles", () => {
  test("lead with the Codeforces ID and problem name", () => {
    expect(
      problemSearchTitle({
        contestId: 1520,
        index: "C",
        name: "Not Adjacent Matrix",
      }),
    ).toBe(
      "Codeforces 1520C: Not Adjacent Matrix - Hints, Editorial & Solution",
    );
    expect(
      problemSearchTitle({ contestId: 921, index: "01", name: "Labyrinth-1" }),
    ).toBe("Codeforces 921/01: Labyrinth-1 - Hints, Editorial & Solution");
  });

  test("fall back to the contest number until the contest name is synced", () => {
    expect(contestDisplayName({ id: 1520, name: null })).toBe(
      "Codeforces Contest 1520",
    );
    expect(
      contestDisplayName({ id: 1520, name: "Codeforces Round 719 (Div. 3)" }),
    ).toBe("Codeforces Round 719 (Div. 3)");
  });

  test("fallback descriptions name the contest and stay within 160 characters", () => {
    const description = problemSocialDescription({
      contestId: 1520,
      contestName: "Codeforces Round 719 (Div. 3)",
      index: "C",
      name: "Not Adjacent Matrix",
      rating: 1000,
      tags: ["constructive algorithms"],
      runState: "SUCCEEDED",
      reviewStatus: "UNREVIEWED",
      hintCount: 5,
      hasEditorial: true,
      seoDescription: null,
      contentUpdatedAt: null,
      hasSolution: true,
    });
    expect(description).toContain("From Codeforces Round 719 (Div. 3)");
    expect(description.length).toBeLessThanOrEqual(160);
  });
});

describe("contest cache tags", () => {
  test("accept valid contest tags and reject malformed ones", () => {
    expect(isSupportedCacheTag(contestTag(1520))).toBe(true);
    expect(isSupportedCacheTag("contest-list")).toBe(true);
    expect(isSupportedCacheTag("contest:0")).toBe(false);
    expect(isSupportedCacheTag("contest:01")).toBe(false);
    expect(isSupportedCacheTag("contest:99999999999")).toBe(false);
    expect(isSupportedCacheTag("contest:12a")).toBe(false);
  });
});

describe("JSON-LD serialization", () => {
  test("escapes < so text cannot close the script element", () => {
    const json = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(json).not.toContain("<");
    expect(JSON.parse(json).name).toBe("</script><script>alert(1)</script>");
  });
});
