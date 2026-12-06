import type { Page } from "@playwright/test";

// Pixel-based colour contrast measurement.
//
// axe cannot resolve text over translucent panels with backdrop-filter on a page
// gradient (it reports "incomplete"), so this measures what is actually painted:
// 1. collect every visible text run (and icon) with its rectangle and its colour,
// 2. make all text and icons transparent and take a screenshot, which leaves
//    exactly the composited background (gradient, glass panels, blur),
// 3. blend the text colour over the worst background pixel inside each rectangle
//    and compute the WCAG 2 contrast ratio.
// It runs in the page so Chromium and Firefox use the same code path.

export interface ContrastItem {
  text: string;
  selector: string;
  ratio: number;
  required: number;
  foreground: string;
  // Disabled controls are exempt from WCAG 1.4.3, but are reported.
  exempt: boolean;
}

interface Collected {
  text: string;
  selector: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity: number;
  required: number;
  exempt: boolean;
}

const HIDE_CSS = `
  *, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important;
    text-shadow: none !important; text-decoration: none !important; caret-color: transparent !important; transition: none !important; animation: none !important; }
  svg { visibility: hidden !important; }
  [data-clip-text] { background: none !important; }
  ::-webkit-calendar-picker-indicator { visibility: hidden !important; }
  ::-webkit-datetime-edit, ::-webkit-datetime-edit-fields-wrapper, ::-webkit-datetime-edit-text,
  ::-webkit-datetime-edit-month-field, ::-webkit-datetime-edit-day-field, ::-webkit-datetime-edit-year-field {
    color: transparent !important; -webkit-text-fill-color: transparent !important; }
  ::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; }
`;

export async function measureContrast(page: Page): Promise<ContrastItem[]> {
  const collected = await page.evaluate((): Collected[] => {
    const out: Collected[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const describe = (el: Element) => {
      const cls = [...el.classList].filter((c) => /^(Mui|Ra)/.test(c)).slice(0, 2).join(".");
      return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
    };
    const opacityOf = (el: Element) => {
      let o = 1;
      for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o;
    };
    const isDisabled = (el: Element) => !!el.closest(":disabled, [aria-disabled='true'], .Mui-disabled");
    const push = (el: Element, rect: DOMRect, text: string, required: number) => {
      if (rect.width < 1 || rect.height < 1) return;
      if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= vw || rect.top >= vh) return;
      // Skip what is clipped, translated out of view or covered by something else
      // (e.g. react-admin's bulk-actions toolbar while nothing is selected).
      const top = document.elementFromPoint(
        Math.min(vw - 1, Math.max(0, rect.left + rect.width / 2)),
        Math.min(vh - 1, Math.max(0, rect.top + rect.height / 2)),
      );
      if (!top || !(el.contains(top) || top.contains(el))) return;
      const style = getComputedStyle(el);
      let color = style.color;
      if (style.webkitBackgroundClip === "text" || style.backgroundClip === "text") {
        // Gradient text: measure its darkest stop (the first colour of the gradient
        // is the lowest-contrast one on the dark app bar) and hide the gradient.
        el.setAttribute("data-clip-text", "");
        color = style.backgroundImage.match(/rgba?\([^)]*\)/)?.[0] ?? color;
      }
      out.push({
        text: text.trim().slice(0, 40),
        selector: describe(el),
        x: Math.max(0, Math.floor(rect.left)),
        y: Math.max(0, Math.floor(rect.top)),
        w: Math.min(vw, Math.ceil(rect.right)) - Math.max(0, Math.floor(rect.left)),
        h: Math.min(vh, Math.ceil(rect.bottom)) - Math.max(0, Math.floor(rect.top)),
        color,
        opacity: opacityOf(el),
        required,
        exempt: isDisabled(el),
      });
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim()) continue;
      if (el.closest("script, style, noscript")) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      const large = size >= 24 || (size >= 18.66 && bold);
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const rect of range.getClientRects()) push(el, rect, n.textContent, large ? 3 : 4.5);
    }
    // Values typed into inputs are not text nodes.
    for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]), textarea")) {
      const value = (el as HTMLInputElement).value;
      // Skip the invisible native input behind MUI's Select (opacity 0).
      if (!value || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      // The input box includes its padding and, under MUI's outline, the border:
      // measure the content box only.
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const l = parseFloat(cs.paddingLeft);
      const t = parseFloat(cs.paddingTop);
      const content = new DOMRect(
        r.left + l,
        r.top + t,
        r.width - l - parseFloat(cs.paddingRight),
        r.height - t - parseFloat(cs.paddingBottom),
      );
      push(el, content, value, 4.5);
    }
    // Icons are UI components / graphics: 3:1.
    for (const svg of document.querySelectorAll("svg")) {
      if (!svg.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      push(svg, svg.getBoundingClientRect(), svg.getAttribute("data-testid") ?? "icon", 3);
    }
    return out;
  });

  const style = await page.addStyleTag({ content: HIDE_CSS });
  // Input values and the caret follow `color`; one frame lets the style apply.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const png = (await page.screenshot({ animations: "disabled", caret: "hide" })).toString("base64");
  if (process.env.CONTRAST_DEBUG) (await import("node:fs")).writeFileSync(process.env.CONTRAST_DEBUG, Buffer.from(png, "base64"));
  await style.evaluate((el) => (el as Element).remove());

  return page.evaluate(
    async ({ items, png }): Promise<ContrastItem[]> => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const scale = img.naturalWidth / window.innerWidth;

      const parse = (css: string): [number, number, number, number] => {
        const c = document.createElement("canvas").getContext("2d")!;
        c.clearRect(0, 0, 1, 1);
        c.fillStyle = css;
        c.fillRect(0, 0, 1, 1);
        const d = c.getImageData(0, 0, 1, 1).data;
        return [d[0]!, d[1]!, d[2]!, d[3]! / 255];
      };
      const lum = (r: number, g: number, b: number) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };

      return items.map((item) => {
        const [fr, fg, fb, fa] = parse(item.color);
        const alpha = fa * item.opacity;
        // Only the middle half of the box: a line box is taller than the glyphs, and
        // its top and bottom rows can touch a drop shadow or a border that the
        // letters never sit on.
        const data = ctx.getImageData(
          Math.round(item.x * scale),
          Math.round((item.y + item.h * 0.25) * scale),
          Math.max(1, Math.round(item.w * scale)),
          Math.max(1, Math.round(item.h * 0.5 * scale)),
        ).data;
        let worst = Infinity;
        for (let i = 0; i < data.length; i += 4) {
          const br = data[i]!, bg = data[i + 1]!, bb = data[i + 2]!;
          const r = fr * alpha + br * (1 - alpha);
          const g = fg * alpha + bg * (1 - alpha);
          const b = fb * alpha + bb * (1 - alpha);
          const l1 = lum(r, g, b);
          const l2 = lum(br, bg, bb);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          if (ratio < worst) worst = ratio;
        }
        return {
          text: item.text,
          selector: item.selector,
          ratio: Math.round(worst * 100) / 100,
          required: item.required,
          foreground: item.color,
          exempt: item.exempt,
        };
      });
    },
    { items: collected, png },
  );
}

// The items that miss their WCAG AA threshold (disabled controls are exempt).
export const failing = (items: ContrastItem[]) =>
  items.filter((i) => !i.exempt && i.ratio < i.required);
