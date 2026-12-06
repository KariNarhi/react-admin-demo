import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import englishMessages from "ra-language-english";
import finnishMessages from "ra-language-finnish";
import en from "./locales/en/translation.json";
import fi from "./locales/fi/translation.json";

// "translation" holds the app's own strings (managed with i18next-cli);
// "ra" holds react-admin's built-in UI messages, which ship as ra-language-*
// packages and are looked up by src/i18nProvider.ts.
export const RA_NS = "ra";

void i18next.use(initReactI18next).init({
  resources: {
    en: { translation: en, [RA_NS]: englishMessages },
    fi: { translation: fi, [RA_NS]: finnishMessages },
  },
  supportedLngs: ["en", "fi"],
  lng: "en", // react-admin restores the user's saved locale on start
  fallbackLng: "en",
  defaultNS: "translation",
  ns: ["translation", RA_NS],
  returnEmptyString: false, // an empty translation falls back (the default since i18next 27)
});

// Keep <html lang> in step with the UI language (screen readers, hyphenation).
const syncHtmlLang = (lng: string) => {
  document.documentElement.lang = lng;
};
syncHtmlLang(i18next.language);
i18next.on("languageChanged", syncHtmlLang);

export default i18next;
