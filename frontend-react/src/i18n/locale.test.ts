// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  disableLocalization,
  enableLocalization,
  localizeProps,
  readStoredLocale,
  setActiveLocale,
  storeLocale,
  translateText,
  UI_LOCALE_STORAGE_KEY,
} from "./locale";

afterEach(() => {
  disableLocalization();
  setActiveLocale("zh-CN");
  localStorage.clear();
});

describe("display-only locale support", () => {
  it("keeps Chinese source copy unchanged by default", () => {
    expect(translateText("登录 Kivisense CRM")).toBe("登录 Kivisense CRM");
  });

  it("localizes exact, composed and structured interface copy in English", () => {
    enableLocalization();
    setActiveLocale("en-US");

    expect(translateText("登录 Kivisense CRM")).toBe("Sign in to Kivisense CRM");
    expect(translateText("36 条 · 1 / 4")).toBe("36 records · 1 / 4");
    expect(translateText("趋势指标")).toBe("Trend Metric");
    expect(
      translateText(
        "单位：条 · 同一创建期，分别计数；可切换指标并点击图表查看记录。",
      ),
    ).toBe(
      "Unit: records · Counted separately in the same creation period. Switch metrics or select the chart to view records.",
    );
    expect(localizeProps({
      title: "统计周期",
      optionList: [{ value: "ALL", label: "全部授权品牌" }],
      rows: [["手机号", "+86 13800012011"]],
    })).toEqual({
      title: "Reporting Period",
      optionList: [{ value: "ALL", label: "All Authorized Brands" }],
      rows: [["Phone", "+86 13800012011"]],
    });
    expect(translateText("阶段")).toBe("Stage");
    expect(translateText("商机资料")).toBe("Deal Data");
    expect(translateText("微信 OpenID")).toBe("WeChat OpenID");
    expect(translateText("微信 UnionID")).toBe("WeChat UnionID");
    expect(translateText("会员Profile")).toBe("Member Profile");
    expect(translateText("未关联")).toBe("Unlinked");
    expect(translateText("关注腕表")).toBe("Interested in Watches");
    expect(translateText("接受营销")).toBe("Accepts Marketing");
    expect(translateText("销售 CRM")).toBe("Sales CRM");
    expect(translateText("会员营销 CRM")).toBe("Member Marketing CRM");
    expect(translateText("新增用户")).toBe("Add User");
    expect(localizeProps({ "data-i18n": "off", children: "资格审查通过，转入正式商机。" })).toEqual({ "data-i18n": "off", children: "资格审查通过，转入正式商机。" });
  });

  it("localizes legacy English interface copy in Chinese without changing CRM data", () => {
    enableLocalization();
    setActiveLocale("zh-CN");

    expect(translateText("Leads")).toBe("线索");
    expect(translateText("All Owners")).toBe("全部负责人");
    expect(translateText("Lead 关联资料缺失，待核验")).toBe("线索 关联资料缺失，待核验");
    expect(localizeProps({
      title: "Create Contact",
      optionList: [{ value: "ALL", label: "All Distributors" }],
      rows: [["Phone", "+86 13800012011"]],
    })).toEqual({
      title: "创建联系人",
      optionList: [{ value: "ALL", label: "全部分销商" }],
      rows: [["电话", "+86 13800012011"]],
    });

    expect(translateText("Noah")).toBe("Noah");
    expect(translateText("Nike China")).toBe("Nike China");
    expect(translateText("Shanghai Partner")).toBe("Shanghai Partner");
    expect(translateText("Image AR")).toBe("Image AR");
    expect(translateText("使用 @Name 提及团队成员")).toBe("使用 @Name 提及团队成员");
  });

  it("stores only the independent display preference", () => {
    localStorage.setItem("kivisense-crm-standalone-sales-v2", "sales-state");
    storeLocale("en-US");

    expect(readStoredLocale()).toBe("en-US");
    expect(localStorage.getItem(UI_LOCALE_STORAGE_KEY)).toBe("en-US");
    expect(localStorage.getItem("kivisense-crm-standalone-sales-v2")).toBe("sales-state");
  });
});
