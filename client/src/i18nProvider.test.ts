import { afterEach, describe, expect, it } from "vitest";
import i18next, { RA_NS } from "./i18n";
import { i18nProvider } from "./i18nProvider";

afterEach(async () => {
  await i18next.changeLanguage("en");
});

describe("i18nProvider", () => {
  it("lists the supported locales", () => {
    expect(i18nProvider.getLocales?.().map((l) => l.locale)).toEqual(["en", "fi"]);
    expect(i18nProvider.getLocale()).toBe("en");
  });

  it("translates react-admin built-in messages", () => {
    expect(i18nProvider.translate("ra.action.save")).toBe("Save");
  });

  it("interpolates %{var} placeholders", () => {
    expect(i18nProvider.translate("ra.action.create_item", { item: "post" })).toBe(
      "Create post",
    );
  });

  it("selects the plural form with smart_count", () => {
    expect(i18nProvider.translate("resources.posts.name", { smart_count: 1 })).toBe("Post");
    expect(i18nProvider.translate("resources.posts.name", { smart_count: 2 })).toBe("Posts");
  });

  it("falls back to the default message (_), then to the key", () => {
    expect(i18nProvider.translate("nope.missing", { _: "Fallback" })).toBe("Fallback");
    expect(i18nProvider.translate("nope.missing")).toBe("nope.missing");
  });

  it("switches to Finnish", async () => {
    await i18nProvider.changeLocale("fi");
    expect(i18nProvider.getLocale()).toBe("fi");
    expect(i18nProvider.translate("ra.action.save")).toBe("Tallenna");
    expect(i18nProvider.translate("resources.posts.name", { smart_count: 2 })).toBe("Julkaisut");
    expect(i18nProvider.translate("editPost")).toBe("Muokkaa julkaisua");
  });

  it("uses the plural form for smart_count 0", () => {
    expect(i18nProvider.translate("resources.posts.name", { smart_count: 0 })).toBe("Posts");
  });

  it("uses the singular form for a plural message without smart_count", () => {
    expect(i18nProvider.translate("resources.posts.name")).toBe("Post");
  });

  it("returns a message without |||| unchanged", () => {
    expect(i18nProvider.translate("ra.action.save", { smart_count: 5 })).toBe("Save");
  });

  it("returns raw messages used as keys verbatim", () => {
    expect(i18nProvider.translate("Error: boom")).toBe("Error: boom");
    const key = "Something broke. Please try again. Details: 500.";
    expect(i18nProvider.translate(key)).toBe(key);
  });

  it("interpolates %{x} inside the _ fallback", () => {
    expect(i18nProvider.translate("nope.missing", { _: "Hello %{name}", name: "Vice" })).toBe(
      "Hello Vice",
    );
  });

  it("ignores an unsupported locale", async () => {
    await i18nProvider.changeLocale("xx");
    expect(i18nProvider.getLocale()).toBe("en");
  });

  it("has the same keys in en and fi", () => {
    const flatten = (value: unknown, prefix = ""): string[] =>
      value !== null && typeof value === "object"
        ? Object.entries(value).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k))
        : [prefix];
    const en = flatten(i18next.getResourceBundle("en", "translation")).sort();
    const fi = flatten(i18next.getResourceBundle("fi", "translation")).sort();
    expect(fi).toEqual(en);
    expect(en.length).toBeGreaterThan(0);
    expect(i18next.hasResourceBundle("fi", RA_NS)).toBe(true);
  });

  it("keeps <html lang> in step with the language", async () => {
    expect(document.documentElement.lang).toBe("en");
    await i18nProvider.changeLocale("fi");
    expect(document.documentElement.lang).toBe("fi");
    await i18nProvider.changeLocale("en");
    expect(document.documentElement.lang).toBe("en");
  });
});
