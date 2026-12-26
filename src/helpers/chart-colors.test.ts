import {
  chartColors,
  chartTheme,
  darkChartParts,
  sliceColors,
} from './chart-colors';
import { config } from './config';

afterEach(() => config.setEnv({}));

it('keeps the API colors, in Karla, while the new look is off', () => {
  expect(sliceColors(['#123456'])).toEqual(['#123456']);
  expect(chartColors().line).toBe('#1D4ED8');
  expect(chartTheme().styleSheet.fontFamily).toMatch(/^Karla/);
});

it('uses one set of colors for every chart in the new look', () => {
  config.setEnv({ NEXT_PUBLIC_FEATURE_NEW_LOOK: 'true' });

  expect(sliceColors(['#123456'])).toEqual(chartColors().slices);
  expect(new Set(chartColors().slices).size).toBe(6);
  expect(chartTheme().styleSheet.fontFamily).toMatch(/^Karla/);
});

it('draws charts in the design system dark colors in the dark theme', () => {
  expect(chartColors('dark').line).toBe('#8FB1FF');
  expect(sliceColors(['#0B2253'], 'dark')).toEqual([
    '#67DDE4',
    '#FFD04D',
    '#9A8CF0',
    '#F3A358',
  ]);
  expect(darkChartParts('dark')?.label.style.fill).toBe('#A9B4CC');
});

it('changes nothing in light charts', () => {
  expect(chartColors('light')).toEqual(chartColors());
  expect(sliceColors(['#123456'], 'light')).toEqual(['#123456']);
  expect(darkChartParts('light')).toBeNull();
});
