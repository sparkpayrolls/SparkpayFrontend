/** @jest-environment node */
import { readFileSync } from 'fs';
import { join } from 'path';

// T-02: words and icons can be read in the dark theme (prd/t-dark-theme.md:
// 4.5 to 1 for normal text, 3 to 1 for large text and icons that carry meaning)
const { tokens } = JSON.parse(
  readFileSync(join(__dirname, 'core/design-tokens.json'), 'utf8'),
).color as { tokens: { name: string; value: { dark: string } }[] };
const dark = Object.fromEntries(tokens.map((t) => [t.name, t.value.dark]));

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (hi + 0.05) / (lo + 0.05);
};

const WORDS = [
  'heading',
  'title',
  'text',
  'muted',
  'link',
  'success-text',
  'warning-text',
  'error-text',
  'neutral-text',
];
const AREAS = ['surface', 'canvas', 'surface-raised', 'hover'];

// words on their own colored areas: buttons, status words, the active menu item
const PAIRS: [string, string][] = [
  ['on-brand', 'brand'],
  ['on-brand', 'brand-dark'],
  ['on-brand', 'error-solid'],
  ['on-brand', 'wallet'],
  ['link', 'brand-wash'],
  ['success-text', 'success-background'],
  ['warning-text', 'warning-background'],
  ['error-text', 'error-background'],
  ['neutral-text', 'neutral-background'],
];

// menu icons, form box edges, focus rings and the chart line
const ICONS: [string, string][] = [
  ['icon-idle', 'canvas'],
  ['link', 'brand-wash'],
  ['field', 'surface'],
  ['field', 'canvas'],
  ['focus', 'surface'],
  ['chart-line', 'surface'],
  ['success-icon', 'canvas'],
];

describe('dark theme contrast', () => {
  it.each(
    WORDS.flatMap((word) => AREAS.map((area) => [word, area] as const)),
  )('%s on %s is at least 4.5 to 1', (word, area) => {
    expect(contrast(dark[word], dark[area])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PAIRS)('%s on %s is at least 4.5 to 1', (word, area) => {
    expect(contrast(dark[word], dark[area])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(ICONS)('%s on %s is at least 3 to 1', (icon, area) => {
    expect(contrast(dark[icon], dark[area])).toBeGreaterThanOrEqual(3);
  });

  it('reads every color it checks from the design system', () => {
    const used = [...WORDS, ...AREAS, ...PAIRS.flat(), ...ICONS.flat()];

    expect(used.filter((name) => !/^#[0-9a-f]{6}$/i.test(dark[name]))).toEqual(
      [],
    );
  });
});
