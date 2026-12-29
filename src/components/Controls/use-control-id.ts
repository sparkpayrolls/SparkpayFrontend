import { useState } from 'react';

let next = 0;

/** A stable id for one control (React 17 has no useId). */
export const useControlId = (prefix = 'sp') => {
  const [id] = useState(() => {
    next += 1;

    return `${prefix}-${next}`;
  });

  return id;
};
