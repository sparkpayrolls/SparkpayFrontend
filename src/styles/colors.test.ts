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

// T-02: the dark theme, from the dark section of design-system/tokens.css
const darkBlock = () => {
  const css = read('styles/core/_colors.scss');
  const start = css.indexOf("[data-theme='dark'] {");

  return css.slice(start, css.indexOf('\n}', start));
};

it('has the same dark values as the design system', () => {
  const css = darkBlock();
  const { tokens } = JSON.parse(read('styles/core/design-tokens.json')).color;
  const different = tokens.filter(
    ({ name, value }: { name: string; value: { dark: string } }) =>
      !css.includes(`--${name}: ${value.dark};`),
  );

  expect(css.length).toBeGreaterThan(0);
  expect(different).toEqual([]);
});

// the same in both themes: the font, a see-through blue, picture colors and
// other companies' colors
const SAME_IN_BOTH = [
  '--app-font',
  '--brand-clear',
  '--accent-blue-soft',
  '--accent-teal',
  '--accent-teal-soft',
  '--accent-cyan',
  '--accent-cyan-soft',
  '--accent-purple',
  '--accent-purple-soft',
  '--art-gold',
  '--art-amber',
  '--social-twitter',
  '--social-linkedin',
];

it('gives every other light color name a dark value', () => {
  const css = read('styles/core/_colors.scss').split('.new-look')[0];
  const dark = darkBlock();
  const names = Array.from(css.matchAll(/(--[\w-]+):/g), (match) => match[1]);
  const missing = names.filter(
    (name) => !SAME_IN_BOTH.includes(name) && !dark.includes(`${name}:`),
  );

  expect(names.length).toBeGreaterThan(100);
  expect(missing).toEqual([]);
});
