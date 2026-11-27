import { describe, expect, it } from "vitest";
import { localizedActivityDetail } from "@/components/ActivityTimeline";

describe("localizedActivityDetail", () => {
  it("localizes complete lead status tokens without replacing substrings", () => {
    expect(localizedActivityDetail("UNQUALIFIED → QUALIFIED", "zh-CN")).toBe("不合格 → 已确认");
    expect(localizedActivityDetail("QUALIFIED → UNQUALIFIED", "zh-CN")).toBe("已确认 → 不合格");
  });

  it("keeps the English transition unchanged in English mode", () => {
    expect(localizedActivityDetail("UNQUALIFIED → QUALIFIED", "en-US")).toBe("UNQUALIFIED → QUALIFIED");
  });
});
