/**
 * A full page load, to this website or another. Nothing kept in memory, such
 * as a token, survives it. `replace` leaves the current page out of the back
 * button's history.
 */
export const leaveTo = (url: string, { replace = false } = {}) =>
  replace ? window.location.replace(url) : window.location.assign(url);
