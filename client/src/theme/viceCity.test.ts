import { createTheme, getContrastRatio } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { viceCityDarkTheme, viceCityLightTheme, viceCityTokens } from "./viceCity";

const dark = createTheme(viceCityDarkTheme);
const light = createTheme(viceCityLightTheme);

describe("viceCity theme", () => {
  it("has the right palette modes", () => {
    expect(dark.palette.mode).toBe("dark");
    expect(light.palette.mode).toBe("light");
  });

  it("defaults text fields and form controls to outlined", () => {
    for (const theme of [dark, light]) {
      expect(theme.components?.MuiTextField?.defaultProps?.variant).toBe("outlined");
      expect(theme.components?.MuiFormControl?.defaultProps?.variant).toBe("outlined");
    }
  });

  describe("contrast (WCAG AA, 4.5:1)", () => {
    it("magenta primary text on white (light)", () => {
      expect(getContrastRatio(light.palette.primary.main, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    });

    it("dark orange secondary text on white (light)", () => {
      expect(getContrastRatio("#b85c00", "#ffffff")).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(light.palette.secondary.main, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    });

    it("error text on white (light)", () => {
      expect(getContrastRatio(light.palette.error.main, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    });

    it("error text on the opaque popup surface (dark)", () => {
      expect(getContrastRatio(dark.palette.error.main, "#2a0e4d")).toBeGreaterThanOrEqual(4.5);
    });

    it("warm yellow text buttons on deep violet (dark)", () => {
      expect(
        getContrastRatio(viceCityTokens.warmYellow, viceCityTokens.deepViolet),
      ).toBeGreaterThanOrEqual(4.5);
    });
  });

  describe("link, UNDO and error colours (measured fixes)", () => {
    // The panel is translucent, so text sits on the page gradient mixed 55% with
    // deep violet: #3b146b at the top, #7b2281 over the magenta stop, #8e3b71 over
    // the coral end (the worst case, when a long list reaches the bottom).
    const darkPanels = ["#3b146b", "#7b2281", "#8e3b71"];
    const linkColor = (t: typeof dark) =>
      ((t.components?.MuiLink?.styleOverrides?.root ?? {}) as { color: string }).color;

    it("dark links stay at 4.5:1 on every panel position", () => {
      for (const bg of darkPanels) {
        expect(getContrastRatio(linkColor(dark), bg)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("light links stay at 4.5:1 on white and the lavender page", () => {
      // Under the app bar's shadow the measured ratio is 4.8:1 (e2e/contrast.spec.ts).
      for (const bg of ["#ffffff", "#f6ecff", "#ffe4f0", "#ffeedd"]) {
        expect(getContrastRatio(linkColor(light), bg)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("links and the flat primary buttons share one colour per mode", () => {
      for (const theme of [dark, light]) {
        const variants = theme.components?.MuiButton?.variants as {
          props: { variant?: string; color?: string };
          style: { color?: string };
        }[];
        const flat = variants.find((v) => v.props.variant === "text" && v.props.color === "primary");
        expect(flat?.style.color).toBe(linkColor(theme));
      }
    });

    it("the UNDO label reaches 4.5:1 on the opaque snackbar surface", () => {
      for (const theme of [dark, light]) {
        const content = theme.components?.MuiSnackbarContent?.styleOverrides?.root as {
          backgroundColor: string;
          color: string;
        };
        const notification = theme.components as unknown as Record<
          string,
          { styleOverrides: { root: Record<string, { color: string }> } }
        >;
        const undo = notification.RaNotification!.styleOverrides.root["& .RaNotification-undo"]!;
        expect(content.backgroundColor).toMatch(/^#[0-9a-f]{6}$/i); // opaque
        expect(getContrastRatio(undo.color, content.backgroundColor)).toBeGreaterThanOrEqual(4.5);
        expect(getContrastRatio(content.color, content.backgroundColor)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("the focused input label is readable on every dark panel position", () => {
      // The floating label sits on the panel, not on the input fill.
      const focused = ((dark.components?.MuiInputLabel?.styleOverrides?.root ?? {}) as Record<string, { color: string }>)[
        "&.Mui-focused"
      ];
      for (const bg of darkPanels) {
        expect(getContrastRatio(focused!.color, bg)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("validation error text is readable on the panel, the glass fill and white", () => {
      for (const bg of [...darkPanels, "#4b1a7e"]) {
        expect(getContrastRatio(dark.palette.error.main, bg)).toBeGreaterThanOrEqual(4.5);
      }
      for (const bg of ["#ffffff", "#fcf9ff", "#f6ecff"]) {
        expect(getContrastRatio(light.palette.error.main, bg)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("the coral brand text stays readable on the app bar violet", () => {
      expect(
        getContrastRatio(viceCityTokens.coralPink, viceCityTokens.deepViolet),
      ).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("uses a light background.default in the light theme", () => {
    // react-admin paints the phone drawer with it; deep violet text on deep violet is unreadable.
    expect(light.palette.background.default).toBe("#f6ecff");
    expect(
      getContrastRatio(light.palette.text.primary, light.palette.background.default),
    ).toBeGreaterThanOrEqual(4.5);
    expect(dark.palette.background.default).toBe(viceCityTokens.deepViolet);
  });

  it("gives the skip link its own readable colours", () => {
    for (const theme of [dark, light]) {
      const root = theme.components?.RaSkipNavigationButton?.styleOverrides?.root as {
        backgroundColor: string;
        color: string;
      };
      expect(getContrastRatio(root.backgroundColor, root.color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the active menu item readable on the light drawer", () => {
    const root = light.components?.RaMenuItemLink?.styleOverrides?.root as Record<
      string,
      { color: string }
    >;
    const active = root["&.RaMenuItemLink-active"];
    // The row is tinted with the 8% magenta hover colour (#f2ddf7 over #f6ecff).
    expect(getContrastRatio(active!.color, "#f2ddf7")).toBeGreaterThanOrEqual(4.5);
  });
});
