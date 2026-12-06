import "@fontsource/bebas-neue/latin.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import { deepmerge } from "@mui/utils";
import {
  defaultDarkTheme,
  defaultLightTheme,
  type RaThemeOptions,
} from "react-admin";

// GTA VI-inspired "Vice City" theme for react-admin / MUI, adapted from the
// gta-vice-city-theme skill's MUI asset. <Admin> applies ThemeProvider and
// CssBaseline itself, so this file exports theme *options* (merged over
// react-admin's own defaults, which keeps sidebar widths and component defaults)
// instead of a created theme. Hex values are used because MUI's colour helpers
// cannot read CSS variables.
//
// Pitfalls carried over from the skill:
// - never use border-image (it disables border-radius); gradient edges are a
//   background layer instead
// - a `variants` override only matches when every prop matches exactly
// - the dark error colour is a light pink on purpose (contrast on violet)
export const viceCityTokens = {
  deepViolet: "#3b146b",
  purple: "#7b208f",
  magenta: "#c9349b",
  coralPink: "#f36a78",
  orange: "#ff9b55",
  warmYellow: "#ffb458",
};

const { deepViolet, purple, magenta, coralPink, orange, warmYellow } =
  viceCityTokens;

const fontDisplay = '"Bebas Neue", Impact, "Arial Narrow", sans-serif';
const fontBody = '"Poppins", -apple-system, "Segoe UI", Roboto, sans-serif';

const sunset = `linear-gradient(90deg, ${coralPink}, ${orange}, ${warmYellow})`;
const rainbow = `linear-gradient(90deg, ${magenta}, ${coralPink}, ${orange}, ${warmYellow})`;
const glow = "0 0 0 0.2rem rgba(255, 180, 88, 0.4)";

const display = {
  fontFamily: fontDisplay,
  fontWeight: 400,
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
};

// Everything that differs between the dark and the light variant.
interface Mode {
  mode: "dark" | "light";
  primary: string;
  secondary: string;
  error: string;
  text: string;
  textSecondary: string;
  divider: string;
  hover: string;
  paper: string;
  glass: string;
  popup: string; // opaque surface for menus, dropdowns and dialogs
  textButton: string; // label colour of flat (text) primary buttons, links and the UNDO action
  labelFocus: string; // floating label of the focused input (it sits on the panel, not on the input fill)
  pageGradient: string;
  background: string; // palette.background.default: drawer on phones, skip link
  panelShadow: string;
  accent: string; // active menu item, focus ring, header underline
  secondaryButton: { color: string; hoverColor: string };
}

const dark: Mode = {
  mode: "dark",
  primary: coralPink,
  secondary: warmYellow,
  error: "#ffc9d2", // 4.8:1 even on the panel over the coral end of the gradient
  text: "#ffffff",
  textSecondary: "rgba(255, 255, 255, 0.75)",
  divider: "rgba(255, 255, 255, 0.14)",
  hover: "rgba(255, 255, 255, 0.07)",
  paper: "rgba(59, 20, 107, 0.55)",
  glass: "rgba(59, 20, 107, 0.75)",
  popup: "#2a0e4d",
  textButton: "#ffcf85", // warm yellow is 4.0:1 on the panel over the coral end of the gradient
  labelFocus: "#ffeccc", // warm yellow is 3.3:1 on the panel behind the floating label
  background: deepViolet,
  pageGradient: `linear-gradient(180deg, ${deepViolet} 0%, ${purple} 40%, ${magenta} 75%, ${coralPink} 100%)`,
  panelShadow: "0 20px 50px rgba(30, 5, 60, 0.45)",
  accent: warmYellow,
  secondaryButton: { color: warmYellow, hoverColor: deepViolet },
};

// Light variant: pale lavender-to-peach page, frosted white panels, deep-violet
// text. Primary text/links use magenta (4.7:1 on white); the secondary colour is
// a darker orange because warm yellow is unreadable as text on light surfaces.
const light: Mode = {
  mode: "light",
  primary: magenta,
  secondary: "#b85c00",
  error: "#b3263e",
  text: deepViolet,
  textSecondary: "rgba(59, 20, 107, 0.75)",
  divider: "rgba(59, 20, 107, 0.14)",
  hover: "rgba(201, 52, 155, 0.08)",
  paper: "rgba(255, 255, 255, 0.82)",
  glass: "rgba(255, 255, 255, 0.92)",
  popup: "#ffffff",
  textButton: "#9a1f74", // magenta is 3.0:1 under the app bar's shadow; this is >= 4.5:1 there
  labelFocus: "#9a1f74",
  background: "#f6ecff",
  pageGradient: "linear-gradient(180deg, #f6ecff 0%, #ffe4f0 60%, #ffeedd 100%)",
  panelShadow: "0 16px 40px rgba(59, 20, 107, 0.16)",
  accent: "#9a1f74", // darker than magenta: >= 4.5:1 on the tinted active menu row over the gradient
  secondaryButton: { color: deepViolet, hoverColor: deepViolet },
};

const build = (m: Mode, base: RaThemeOptions): RaThemeOptions => {
  const panel = {
    background: `${rainbow} top / 100% 4px no-repeat, ${m.paper}`,
    border: `1px solid ${m.divider}`,
    borderRadius: 16,
    boxShadow: m.panelShadow,
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
  };

  // Menus, dropdowns and dialogs must be opaque: background.paper is
  // translucent on purpose (frosted panels) and would show the page through them.
  const popup = {
    backgroundColor: m.popup,
    backgroundImage: "none",
    border: `1px solid ${m.divider}`,
    borderRadius: 12,
    boxShadow: "0 20px 50px rgba(30, 5, 60, 0.55)",
  };

  const overrides: RaThemeOptions = {
    palette: {
      mode: m.mode,
      primary: { main: m.primary, contrastText: deepViolet },
      secondary: { main: m.secondary, contrastText: deepViolet },
      error: { main: m.error },
      background: { default: m.background, paper: m.paper },
      text: { primary: m.text, secondary: m.textSecondary },
      divider: m.divider,
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: fontBody,
      h1: display,
      h2: display,
      h3: display,
      h4: { ...display, fontSize: "2.5rem" },
      h5: display,
      h6: { ...display, fontSize: "1.5rem" },
      button: {
        fontFamily: fontDisplay,
        fontSize: "1.25rem",
        fontWeight: 400,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            minHeight: "100vh",
            backgroundAttachment: "fixed",
            background: m.pageGradient,
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            // backgroundImage only: AppBar's colour variants set backgroundColor,
            // so the violet fill is a gradient layer and cannot be overridden.
            backgroundImage: `${rainbow}, linear-gradient(${deepViolet}, ${deepViolet})`,
            backgroundSize: "100% 4px, 100% 100%",
            backgroundPosition: "bottom, center",
            backgroundRepeat: "no-repeat",
            color: "#ffffff",
            boxShadow: "0 10px 30px rgba(30, 5, 60, 0.45)",
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none" },
        },
      },
      MuiPopover: { styleOverrides: { paper: popup } },
      MuiDialog: { styleOverrides: { paper: popup } },
      MuiAutocomplete: { styleOverrides: { paper: popup } },
      // react-admin renders its own cards; give them the panel look.
      RaList: { styleOverrides: { root: { "& .RaList-content": panel } } },
      RaEdit: { styleOverrides: { root: { "& .RaEdit-card": panel } } },
      RaCreate: { styleOverrides: { root: { "& .RaCreate-card": panel } } },
      RaLayout: {
        styleOverrides: {
          root: {
            // react-admin paints its layout with background.default, which would
            // hide the page gradient set on the body above.
            backgroundColor: "transparent",
            "& .RaLayout-content": {
              backgroundColor: "transparent",
              paddingBottom: 24,
              "@media (max-width:600px)": { paddingInline: 8 },
            },
          },
        },
      },
      // The form toolbar defaults to an opaque background.paper strip.
      RaToolbar: {
        styleOverrides: {
          root: {
            backgroundColor: "transparent",
            borderTop: `1px solid ${m.divider}`,
          },
        },
      },
      // Phones show the sidebar as an opaque drawer painted with
      // background.default, which must contrast with the menu text in both modes.
      RaSidebar: {
        styleOverrides: {
          root: {
            "@media (max-width:600px)": { backgroundColor: m.background },
          },
        },
      },
      // The skip link is painted with background.default and primary.contrastText
      // (deep violet), i.e. violet on violet in dark mode: give it its own colours.
      RaSkipNavigationButton: {
        styleOverrides: {
          root: {
            backgroundColor: warmYellow,
            color: deepViolet,
            "&:hover": { backgroundColor: warmYellow },
          },
        },
      },
      RaMenuItemLink: {
        styleOverrides: {
          root: {
            ...display,
            fontSize: "1.2rem",
            borderRadius: 8,
            marginInline: 8,
            minHeight: 48,
            "&.RaMenuItemLink-active": {
              color: m.accent,
              background: m.hover,
              boxShadow: `inset 3px 0 0 ${m.accent}`,
              "& .RaMenuItemLink-icon": { color: m.accent },
            },
          },
        },
      },
      RaDatagrid: {
        styleOverrides: {
          root: {
            "& .RaDatagrid-headerCell": {
              ...display,
              fontSize: "1.15rem",
              backgroundColor: "transparent",
              color: m.textSecondary,
              borderBottom: `2px solid ${magenta}`,
            },
            "& .RaDatagrid-row:hover": { backgroundColor: m.hover },
            "& .RaDatagrid-rowCell": { borderBottomColor: m.divider },
          },
        },
      },
      RaSimpleList: {
        styleOverrides: {
          root: {
            "& .MuiListItemButton-root": { paddingBlock: 14 },
            "& .MuiListItemText-primary": { fontWeight: 600 },
            "& .MuiListItem-root, & .MuiListItemButton-root": {
              borderBottom: `1px solid ${m.divider}`,
            },
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 8, paddingInline: "1.25rem" },
          sizeSmall: { fontSize: "1.1rem" },
        },
        variants: [
          {
            props: { variant: "contained", color: "primary" },
            style: {
              color: deepViolet,
              background: sunset,
              boxShadow: "none",
              "&:hover, &.Mui-focusVisible": {
                filter: "brightness(1.08)",
                boxShadow: glow,
              },
              "&.Mui-disabled": {
                background: m.divider,
                color: m.textSecondary,
              },
            },
          },
          {
            // Flat toolbar/row buttons (Create, Export, Edit): the default
            // primary colour was too dim on the violet page in dark mode.
            props: { variant: "text", color: "primary" },
            style: {
              color: m.textButton,
              "&:hover, &.Mui-focusVisible": { backgroundColor: m.hover },
            },
          },
          {
            props: { variant: "outlined", color: "secondary" },
            style: {
              color: m.secondaryButton.color,
              background: m.glass,
              border: `2px solid ${warmYellow}`,
              "&:hover, &.Mui-focusVisible": {
                color: m.secondaryButton.hoverColor,
                background: warmYellow,
                border: `2px solid ${warmYellow}`,
                boxShadow: glow,
              },
            },
          },
        ],
      },
      // Links (e.g. the mailto link in the users list) were coral on the violet
      // glass in dark mode (4.3:1) and magenta in light mode (marginal).
      MuiLink: { styleOverrides: { root: { color: m.textButton } } },
      // The undo notification: MUI's default snackbar is an inverse surface, which
      // left the primary-coloured UNDO button at 2.3:1 (dark) and 3.7:1 (light).
      // Use the opaque popup surface and the high-contrast text-button colour.
      MuiSnackbarContent: {
        styleOverrides: {
          root: {
            backgroundColor: m.popup,
            color: m.text,
            border: `1px solid ${m.divider}`,
            boxShadow: "0 20px 50px rgba(30, 5, 60, 0.55)",
          },
        },
      },
      RaNotification: {
        styleOverrides: {
          root: { "& .RaNotification-undo": { color: m.textButton } },
        },
      },
      // The selected page number is white on a translucent tint, which is 3.6:1 over
      // the coral end of the gradient in dark mode: give it an opaque fill.
      ...(m.mode === "dark"
        ? {
            MuiPaginationItem: {
              styleOverrides: {
                root: {
                  "&.Mui-selected, &.Mui-selected:hover": {
                    backgroundColor: m.popup,
                    border: `1px solid ${m.divider}`,
                  },
                },
              },
            },
          }
        : {}),
      // react-admin defaults inputs to the "filled" variant; the theme styles
      // outlined inputs, so switch the defaults.
      MuiTextField: { defaultProps: { variant: "outlined" } },
      MuiFormControl: { defaultProps: { variant: "outlined" } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            background: m.glass,
            "& .MuiOutlinedInput-notchedOutline": {
              borderWidth: 2,
              borderColor: magenta,
            },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: coralPink,
            },
            "&.Mui-focused": { boxShadow: glow },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: warmYellow,
            },
            "&.Mui-error .MuiOutlinedInput-notchedOutline": {
              borderColor: m.error,
            },
          },
          input: {
            "&::placeholder": { color: m.textSecondary, opacity: 1 },
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: { "&.Mui-focused": { color: m.labelFocus } },
        },
      },
    },
  };

  return deepmerge(base, overrides);
};

export const viceCityDarkTheme = build(dark, defaultDarkTheme);
export const viceCityLightTheme = build(light, defaultLightTheme);
