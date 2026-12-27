/** @jest-environment node */
import { readdirSync, readFileSync } from 'fs';
import { join, relative, sep } from 'path';

const SRC = join(__dirname, '..');

// Where colors are defined, and the public website, which has its own.
const ALLOWED = [
  /^styles\/core\/_(colors|color-variables)\.scss$/,
  /^helpers\/chart-colors\.ts$/,
  /^styles\/marketing\//,
  /^styles\/pages\/_(home|home\.old|about-us|pricing|book-a-demo)\.scss$/,
  /^styles\/components\/_(aboutLayout|defaultLayout|defaultLayout\.old)\.scss$/,
  /^components\/(Landing|marketing)\//,
  /^components\/Modals\/JoinWaitListModal\.component\.tsx$/,
];
const TYPED_COLOR =
  /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(rgb|hsl)a?\([^)]*\)/gi;

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);

    // Windows separates folders with a backslash; the lists here use a slash
    return entry.isDirectory()
      ? files(path)
      : [relative(SRC, path).split(sep).join('/')];
  });
// a Windows checkout can have CRLF line endings
const read = (file: string) =>
  readFileSync(join(SRC, file), 'utf8').replace(/\r\n/g, '\n');

const screens = files(SRC).filter(
  (file) =>
    /\.(tsx?|scss)$/.test(file) &&
    !/\.test\.tsx?$/.test(file) &&
    !ALLOWED.some((allowed) => allowed.test(file)),
);

// the logo never changes with the theme
const withoutLogo = (text: string) =>
  text.replace(/export const SparkpaySVG = [\s\S]*?\n\);\n/, '');

it('dashboard screens take their colors from styles/core/_colors.scss', () => {
  const typed = screens.flatMap((file) =>
    (withoutLogo(read(file)).match(TYPED_COLOR) || []).map(
      (color) => `${file}: ${color}`,
    ),
  );

  expect(screens.length).toBeGreaterThan(100);
  expect(typed).toEqual([]);
});

it('every color name in use exists', () => {
  const names = (text: string, pattern: RegExp) =>
    Array.from(text.matchAll(pattern), (match) => match[1]);
  const defined = new Set(
    files(SRC)
      .filter((file) => file.endsWith('.scss'))
      .flatMap((file) => names(read(file), /(--[\w-]+):/g)),
  );
  const missing = screens.flatMap((file) =>
    names(read(file), /var\((--[\w-]+)\)/g)
      .filter((name) => !defined.has(name))
      .map((name) => `${file}: ${name}`),
  );

  expect(missing).toEqual([]);
});

it('has the same values as the design system', () => {
  const css = read('styles/core/_colors.scss').split('.new-look')[0];
  const { tokens } = JSON.parse(read('styles/core/design-tokens.json')).color;
  const different = tokens.filter(
    ({ name, value }: { name: string; value: { light: string } }) =>
      !css.includes(`--${name}: ${value.light};`),
  );

  expect(tokens.length).toBeGreaterThan(30);
  expect(different).toEqual([]);
});

// T-02: what each name is set to, in light and in dark
const setsOf = () => {
  const css = read('styles/core/_colors.scss');
  const valuesIn = (part: string) =>
    new Map(
      Array.from(
        part.matchAll(/^ {2}--([\w-]+):\s*([^;]+);/gm),
        ([, name, value]) => [name, value] as [string, string],
      ),
    );

  return {
    light: valuesIn(css.split('.new-look')[0]),
    look: valuesIn(css.split('.new-look')[1].split('[data-theme')[0]),
    dark: valuesIn(css.split("[data-theme='dark']")[1]),
  };
};

it('has the dark values of the design system', () => {
  const { dark } = setsOf();
  const { tokens } = JSON.parse(read('styles/core/design-tokens.json')).color;

  expect(
    tokens.filter(
      ({ name, value }: { name: string; value: { dark: string } }) =>
        dark.get(name) !== value.dark,
    ),
  ).toEqual([]);
});

it('gives every color a dark value, unless it suits both', () => {
  const { light, look, dark } = setsOf();
  const sameInBoth =
    /^(app-font|(error|warning|neutral)-solid|(error|success|warning)-(light|soft|icon|bright)|accent-(teal|cyan|purple|blue)(-soft)?|art-(gold|amber)|social-.*)$/;
  const missing = [
    ...Array.from(light.keys()),
    ...Array.from(look.keys()),
  ].filter((name) => !dark.has(name) && !sameInBoth.test(name));

  expect(missing).toEqual([]);
});

it('kept light as it was when words in brand blue became links', () => {
  const { light } = setsOf();

  expect(light.get('link')).toBe(light.get('brand'));
  expect(light.get('link-strong')).toBe(light.get('brand-dark'));
  expect(light.get('error-solid')).toBe(light.get('error-text'));
  expect(light.get('warning-solid')).toBe(light.get('warning-text'));
  expect(light.get('neutral-solid')).toBe(light.get('neutral-text'));
  expect(light.get('wallet')).toBe(light.get('icon-ink'));
});

// V-18: words stay readable on the page, the number cards and the table
// headings, in light and in dark (WCAG AA: 4.5 to 1 for normal text)
describe('contrast', () => {
  const luminance = (hex: string) => {
    const full =
      hex.length === 4
        ? hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
        : hex.slice(0, 7);
    const [r, g, b] = [1, 3, 5].map((at) => {
      const c = parseInt(full.slice(at, at + 2), 16) / 255;

      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);

    return (high + 0.05) / (low + 0.05);
  };
  const { light, look, dark } = setsOf();
  // the dashboard: the light names, then its look, then dark on top
  const lightSet = new Map([...Array.from(light), ...Array.from(look)]);
  const darkSet = new Map([...Array.from(lightSet), ...Array.from(dark)]);
  const words = [
    'heading',
    'title',
    'text',
    'muted',
    'link',
    'success-text',
    'warning-text',
    'error-text',
  ];
  const backgrounds = ['surface', 'canvas', 'card-muted', 'table-head'];

  it.each([
    ['light', lightSet],
    ['dark', darkSet],
  ] as const)('is at least 4.5 to 1 in %s', (_, set) => {
    const low = words.flatMap((word) =>
      backgrounds
        .map((background) => ({
          pair: `${word} on ${background}`,
          ratio: ratio(set.get(word) as string, set.get(background) as string),
        }))
        .filter((check) => check.ratio < 4.5),
    );

    expect(low).toEqual([]);
    expect(
      ratio(set.get('on-brand') as string, set.get('brand') as string),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('gives cards and table headings a color of their own (V-18)', () => {
    expect(lightSet.get('card-muted')).toBe('#f7f9fb');
    expect(lightSet.get('table-head')).toBe('#f7f9fb');
    expect(lightSet.get('canvas')).toBe('#ffffff');
    expect(darkSet.get('card-muted')).toBe('#212941');
    expect(darkSet.get('table-head')).toBe(darkSet.get('card-muted'));
  });
});
