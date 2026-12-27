import { isDark } from './theme';

// V-10: the dashboard's charts
const light = {
  bar: '#B9CFF9',
  line: '#1D4ED8',
  slices: ['#1D4ED8', '#12A594', '#F0A431', '#8168DC', '#D95C8F', '#64718A'],
};

// T-02: the chart colors of the dark set, and more slices that show on it
const dark = {
  bar: '#2F4A8F',
  line: '#8FB1FF',
  slices: ['#8FB1FF', '#67DDE4', '#FFD04D', '#9A8CF0', '#F3A358', '#A9B4CC'],
};

/**
 * Colors for charts. They are drawn on a canvas, which cannot read the names
 * in styles/core/_colors.scss, so the values are written here.
 */
export const chartColors = () => (isDark() ? dark : light);

/** Chart text is drawn too, so it needs the font and its colors by value. */
export const chartTheme = () => {
  const fontFamily = "Karla, 'Plus Jakarta Sans', sans-serif";

  return {
    styleSheet: isDark()
      ? {
          fontFamily,
          axisLabelFillColor: '#A9B4CC',
          axisLineBorderColor: '#2E3753',
          axisTickLineBorderColor: '#2E3753',
          axisGridBorderColor: '#262E47',
          pieceBorderColor: '#101522',
          crossLineColor: '#66718F',
          tooltipContainerFillColor: '#212941',
          tooltipTextFillColor: '#EEF2FB',
        }
      : { fontFamily },
  };
};
