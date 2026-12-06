import type { I18nProvider } from "react-admin";
import i18next, { RA_NS } from "./i18n";

const LOCALES = [
  { locale: "en", name: "English" },
  { locale: "fi", name: "Suomi" },
];

// react-admin messages use Polyglot syntax: `%{name}` placeholders and
// `one |||| other` plural forms selected by `smart_count`.
// English and Finnish both use "one" for exactly 1 and "other" otherwise.
function pickPlural(message: string, smartCount: unknown): string {
  if (!message.includes("||||")) return message;
  const forms = message.split("||||").map((form) => form.trim());
  const count = typeof smartCount === "number" ? smartCount : 1;
  return (count === 1 ? forms[0] : (forms[1] ?? forms[0])) ?? message;
}

export const i18nProvider: I18nProvider = {
  translate: (key, options = {}) => {
    const { _: defaultMessage, ...values } = options;
    const message = i18next.t(key, {
      ...values,
      ns: [RA_NS, "translation"],
      defaultValue: defaultMessage ?? key,
      interpolation: { prefix: "%{", suffix: "}", escapeValue: false },
    }) as string;
    return pickPlural(message, values.smart_count);
  },
  changeLocale: async (locale) => {
    await i18next.changeLanguage(locale);
  },
  getLocale: () => i18next.resolvedLanguage ?? i18next.language,
  getLocales: () => LOCALES,
};
