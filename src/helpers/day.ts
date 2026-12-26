import moment, { Moment } from 'moment';

/** How a day is written on every page: December 28, 2026. */
export const DAY_FORMAT = 'MMMM D, YYYY';

/** What someone may type. In a date of numbers only, the day comes first. */
const TYPED = [
  DAY_FORMAT,
  'MMMM D YYYY',
  'MMM D, YYYY',
  'MMM D YYYY',
  'D MMMM YYYY',
  'D MMM YYYY',
  'YYYY-MM-DD',
  'D/M/YYYY',
  'D-M-YYYY',
  'D.M.YYYY',
];

/** The day someone typed, as 2026-12-28. Null when it cannot be read. */
export const readDay = (text: string): string | null => {
  const day = moment(text.trim(), TYPED, 'en', true);

  return day.isValid() ? day.format('YYYY-MM-DD') : null;
};

const WEEK_FROM_MONDAY = 'en-monday';
if (!moment.locales().includes(WEEK_FROM_MONDAY)) {
  const current = moment.locale();
  moment.defineLocale(WEEK_FROM_MONDAY, {
    parentLocale: 'en',
    week: { dow: 1, doy: 4 },
  });
  // defining one also selects it, for the whole website
  moment.locale(current);
}

/** The calendar's own words, with the week starting on Monday. */
export const calendarLocale = <T extends { lang: object }>(words: T): T => ({
  ...words,
  lang: {
    ...words.lang,
    locale: WEEK_FROM_MONDAY,
    monthFormat: 'MMMM',
    shortWeekDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
});

/** The library reads a moment; an empty or unreadable day is null. */
export const toMoment = (day?: string): Moment | null => {
  const read = day ? moment(day, 'YYYY-MM-DD', true) : null;

  return read?.isValid() ? read : null;
};
