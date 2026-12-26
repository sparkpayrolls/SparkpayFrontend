import { isFeatureOn } from './features';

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

/**
 * Colors for charts. They are drawn on a canvas, which cannot read the names
 * in styles/core/_colors.scss, so the values are written here.
 */
export const chartColors = () => (isFeatureOn('newLook') ? newLook : today);

/** Slice colors for a chart whose colors came from the API. */
export const sliceColors = (fromApi: string[]) =>
  isFeatureOn('newLook') ? newLook.slices : fromApi;

/** Chart text is drawn too, so it needs the font by name. */
export const chartTheme = () =>
  isFeatureOn('newLook')
    ? { styleSheet: { fontFamily: "Karla, 'Plus Jakarta Sans', sans-serif" } }
    : { styleSheet: { fontFamily: 'Karla, Helvetica, Arial, sans-serif' } };
