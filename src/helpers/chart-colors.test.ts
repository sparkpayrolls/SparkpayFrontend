import { chartColors, chartTheme } from './chart-colors';

// V-18: one look, so one set of chart colors in light
it('uses one set of colors for every chart, in Karla', () => {
  expect(chartColors().line).toBe('#1D4ED8');
  expect(new Set(chartColors().slices).size).toBe(6);
  expect(chartTheme().styleSheet.fontFamily).toMatch(/^Karla/);
});
