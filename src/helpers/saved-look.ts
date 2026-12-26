export type Look = 'legacy' | 'modern';

const KEY = 'sparkpay-look';

/** The look this person picked in this browser, or null before they pick. */
export const savedLook = (): Look | null => {
  try {
    const look = window.localStorage.getItem(KEY);

    return look === 'legacy' || look === 'modern' ? look : null;
  } catch {
    // no window on the server, or storage is blocked
    return null;
  }
};

export const saveLook = (look: Look) => {
  try {
    window.localStorage.setItem(KEY, look);
  } catch {
    // storage is blocked: the look stays as it is
  }
};
