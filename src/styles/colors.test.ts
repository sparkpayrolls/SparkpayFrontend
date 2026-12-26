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
