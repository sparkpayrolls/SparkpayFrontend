import { chartColors, chartTheme, sliceColors } from './chart-colors';
import { config } from './config';

afterEach(() => config.setEnv({}));

it('keeps the API colors and the default font while the new look is off', () => {
  expect(sliceColors(['#123456'])).toEqual(['#123456']);
  expect(chartColors().line).toBe('#2563EB');
  expect(chartTheme()).toBeUndefined();
});

it('uses one set of colors for every chart in the new look', () => {
  config.setEnv({ NEXT_PUBLIC_FEATURE_NEW_LOOK: 'true' });

  expect(sliceColors(['#123456'])).toEqual(chartColors().slices);
  expect(new Set(chartColors().slices).size).toBe(6);
  expect(chartTheme()?.styleSheet.fontFamily).toContain('Plus Jakarta Sans');
});
