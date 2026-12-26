/**
 * Writes src/styles/antd-dark.css: the colors of the Ant Design parts we use,
 * as our own color names, for the dark theme only (T-02). Ant Design 4 has
 * fixed light colors.
 *
 *   node scripts/make-antd-dark.js
 *
 * Run it again after using a new Ant Design part (add it to PARTS) or changing
 * the antd version. antd-dark.test.ts fails while the file is out of date.
 */
const fs = require('fs');
const path = require('path');
const postcss = require('postcss');

// by path, as jest swaps .css packages for an empty one
const ANTD = path.join(__dirname, '../node_modules/antd/dist/antd.css');
const PARTS =
  'alert|btn|checkbox|drawer|dropdown|empty|input|menu|modal|picker|popover|radio|select|skeleton|spin|switch|tabs|tooltip';
// Ant Design also colors plain headings, links and table captions
const PLAIN = /^(h[1-6]|a|a:hover|a:active|body|caption|legend|mark)$/;
// these float over the page, so their background is lighter
const FLOATS =
  /\.ant-(drawer|dropdown|modal|popover|picker-|select-dropdown|menu)/;
const COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;

// [Ant Design's color, our name for words, lines and icons, our name for backgrounds]
const NAMES = [
  [/^(#000|rgba\(0,0,0,\.(65|67|85|88)\))$/, 'heading', 'heading'],
  [/^rgba\(0,0,0,\.45\)$/, 'text', 'overlay'],
  [/^(rgba\(0,0,0,\.(2|25|35)\)|#bfbfbf)$/, 'muted', 'icon-idle'],
  [/^rgba\(0,0,0,\.75\)$/, 'heading', 'neutral-background'],
  [/^rgba\(0,0,0,\.(0\d+|1)\)$/, 'line', 'hover'],
  [/^rgba\((190,190,190,\.2|129,129,129,\.24)\)$/, 'line', 'hover'],
  [/^#(d9d9d9|e6e6e6)$/, 'line-strong', 'neutral-background'],
  [/^#(f0f0f0|f4f4f4|f5f5f5|f5f5f7|fafafa)$/, 'line', 'hover'],
  [/^#(1890ff|40a9ff|096dd9|69c0ff)$/, 'link', 'brand'],
  [/^#(e6f7ff|bae7ff|91d5ff|cbe6ff|7ec1ff)$/, 'brand-wash', 'brand-wash'],
  [/^#(ff4d4f|ff7875|d9363e|f5222d)$/, 'error-text', 'error-solid'],
  [/^#(fff2f0|fff1f0|ffccc7)$/, 'error-background', 'error-background'],
  [/^#52c41a$/, 'success-text', 'success-text'],
  [/^#(f6ffed|b7eb8f)$/, 'success-background', 'success-background'],
  [/^#(faad14|ffc53d)$/, 'warning-text', 'warning-text'],
  [/^#(fffbe6|ffe58f)$/, 'warning-background', 'warning-background'],
];

const nameFor = (typed, prop, selector) => {
  const color = typed
    .toLowerCase()
    .replace(/\s/g, '')
    .replace('#ffffff', '#fff')
    .replace(',0.', ',.');

  if (prop.includes('shadow') && color.startsWith('rgba(0,0,0')) {
    return 'rgba(0, 0, 0, 0.45)';
  }
  if (/^rgba\((24,144,255|255,77,79|250,173,20)/.test(color)) {
    return 'var(--brand-veil-active)';
  }
  if (color === '#fff') {
    if (/^(color|fill)$/.test(prop)) return 'var(--on-brand)';
    // the knob of a switch and the tick in a check box stay white
    if (/switch-handle|-inner:?:after/.test(selector)) return null;

    return FLOATS.test(selector) ? 'var(--surface-raised)' : 'var(--surface)';
  }
  const found = NAMES.find(([pattern]) => pattern.test(color));

  return found
    ? `var(--${prop.startsWith('background') ? found[2] : found[1]})`
    : null;
};

const darkRule = (rule) => {
  const selectors = rule.selectors.filter(
    (selector) =>
      PLAIN.test(selector) ||
      new RegExp(`\\.ant-(${PARTS})(?![a-z])`).test(selector),
  );
  const lines = [];
  rule.walkDecls((decl) => {
    const value = decl.value.replace(
      COLOR,
      (typed) => nameFor(typed, decl.prop, rule.selector) || typed,
    );
    if (value === decl.value) return;
    lines.push(
      `  ${decl.prop}: ${value}${decl.important ? ' !important' : ''};`,
    );
  });
  if (!selectors.length || !lines.length) return [];

  // :where adds no weight, so our own styles still win, as they do in light
  return [
    `${selectors
      .map((selector) => `:where([data-theme='dark']) ${selector}`)
      .join(',\n')} {\n${lines.join('\n')}\n}`,
  ];
};

const make = () => {
  const css = fs.readFileSync(ANTD, 'utf8');
  const rules = [];
  postcss.parse(css).walkRules((rule) => {
    const { parent } = rule;
    if (parent.type === 'atrule' && parent.name !== 'media') return;
    darkRule(rule).forEach((text) =>
      rules.push(
        parent.type === 'atrule'
          ? `@media ${parent.params} {\n${text}\n}`
          : text,
      ),
    );
  });

  return `/* Written by scripts/make-antd-dark.js. Do not edit by hand. */\n${rules.join(
    '\n',
  )}\n`;
};

module.exports = { make };

if (require.main === module) {
  fs.writeFileSync(path.join(__dirname, '../src/styles/antd-dark.css'), make());
}
