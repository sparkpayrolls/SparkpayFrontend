/** @jest-environment node */
import { readFileSync } from 'fs';
import { join } from 'path';
import { make } from '../../scripts/make-antd-dark';

const css = readFileSync(join(__dirname, 'antd-dark.css'), 'utf8').replace(
  /\r\n/g,
  '\n',
);

it('is up to date: run node scripts/make-antd-dark.js if this fails', () => {
  expect(css).toBe(make());
});

it('only applies in dark, and never outweighs our own styles', () => {
  const selectors = css
    .split('\n')
    .filter((line) => /^[^ }@/]/.test(line) && /[{,]$/.test(line));

  expect(selectors.length).toBeGreaterThan(300);
  expect(
    selectors.filter(
      (line) => !line.startsWith(":where([data-theme='dark']) "),
    ),
  ).toEqual([]);
});
