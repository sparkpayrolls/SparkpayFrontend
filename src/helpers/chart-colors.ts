import { isFeatureOn } from './features';
import type { Theme } from './theme';

const today = {
  bar: '#B9CFF9',
  line: '#1D4ED8',
  slices: ['#0B2253', '#6D7A98', '#42D0C8'],
};

// V-10: the new look's charts
const newLook = {
  bar: '#B9CFF9',
  line: '#1D4ED8',
  slices: ['#1D4ED8', '#12A594', '#F0A431', '#8168DC', '#D95C8F', '#64718A'],
};

// T-02: the dark theme's charts, from the dark section of design-system/tokens.css
// (chart-line, brand, chart-1 to chart-4, text, line-strong, surface)
const dark = {
  bar: '#2A5CEC',
  line: '#8FB1FF',
  slices: ['#67DDE4', '#FFD04D', '#9A8CF0', '#F3A358'],
  text: '#A9B4CC',
  grid: '#2E3753',
  surface: '#101522',
};

/**
 * Colors for charts. They are drawn on a canvas, which cannot read the names
 * in styles/core/_colors.scss, so the values are written here.
 */
export const chartColors = (theme: Theme = 'light') =>
  theme === 'dark' ? dark : isFeatureOn('newLook') ? newLook : today;

/** Slice colors for a chart whose colors came from the API. */
export const sliceColors = (fromApi: string[], theme: Theme = 'light') =>
  theme === 'dark'
    ? dark.slices
    : isFeatureOn('newLook')
    ? newLook.slices
    : fromApi;

/**
 * Axis words, grid lines and slice edges for the dark theme. Nothing in light,
 * so light charts are drawn exactly as before.
 */
export const darkChartParts = (theme: Theme) =>
  theme === 'dark'
    ? {
        label: { style: { fill: dark.text } },
        grid: { line: { style: { stroke: dark.grid, lineDash: [6, 8] } } },
        line: { style: { stroke: dark.grid } },
        sliceEdge: { stroke: dark.surface, lineWidth: 1 },
      }
    : null;

/** Chart text is drawn too, so it needs the font by name. */
export const chartTheme = () =>
  isFeatureOn('newLook')
    ? { styleSheet: { fontFamily: "Karla, 'Plus Jakarta Sans', sans-serif" } }
    : { styleSheet: { fontFamily: 'Karla, Helvetica, Arial, sans-serif' } };
