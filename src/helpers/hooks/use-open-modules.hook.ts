import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { HrModules } from 'src/api/types';

type Answer = { company: string; modules: HrModules | null };

// kept between pages, so only the first HR page waits for an answer
let last: Answer | undefined;

/**
 * The HR modules a company can open. `undefined` while asking for the first
 * time, `null` when the server could not say: show the page then, as the
 * server still refuses a closed module. Asked again on every new `page`, so a
 * module that was just bought opens without logging in again.
 */
export const useOpenModules = (
  company: string | undefined,
  page: string | undefined,
): HrModules | null | undefined => {
  const [answer, setAnswer] = useState(last);

  useEffect(() => {
    if (!company || !page) return undefined;

    let current = true;
    const keep = (modules: HrModules | null) => {
      if (!current) return;
      last = modules ? { company, modules } : undefined;
      setAnswer({ company, modules });
    };
    $api.hrModules
      .getOpenModules()
      .then(keep)
      .catch(() => keep(null));

    return () => {
      current = false;
    };
  }, [company, page]);

  return answer && answer.company === company ? answer.modules : undefined;
};
