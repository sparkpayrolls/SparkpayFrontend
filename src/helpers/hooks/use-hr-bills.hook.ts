import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { useAppSelector } from 'src/redux/hooks';
import { Util } from '../util';

// kept between pages, so the menu does not ask on every one of them
let last: { company: string; hasBills: boolean } | undefined;

/**
 * Whether to show the way to the HR bills: only to people who can open
 * Payroll, and only when there are bills. A server without bills has none.
 */
export const useHasHrBills = (): boolean => {
  const administrator = useAppSelector((state) => state.administrator);
  const company = administrator?.company?.id;
  const canSee = Util.canActivate([['Payroll', 'read']], administrator);
  const [answer, setAnswer] = useState(last);

  useEffect(() => {
    if (!company || !canSee || last?.company === company) return undefined;

    let current = true;
    const ask = async () => {
      let hasBills = false;
      try {
        hasBills = (await $api.hrModules.getBills()).length > 0;
      } catch (error) {
        // no answer is not "no bills": ask again on the next page
        if (HttpError.parse(error).status !== 404) return;
      }
      if (!current) return;
      last = { company, hasBills };
      setAnswer(last);
    };
    ask();

    return () => {
      current = false;
    };
  }, [company, canSee]);

  return canSee && answer?.company === company && !!answer?.hasBills;
};
