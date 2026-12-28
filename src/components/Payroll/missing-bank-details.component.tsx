import Link from 'next/link';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Employee, PayrollStatus } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';

type Person = Pick<Employee, 'id' | 'firstname' | 'lastname'>;

const SHOWN = 5;

const NOT_MADE =
  'Your wallet is still charged for them. Add their bank details first, or leave them out.';
const BEFORE_IT_RUNS =
  'Add their bank details before this payroll runs, and they are paid with everyone else.';
/** What to do while the payroll is like this. Nothing to say for the rest. */
const WORDS: Partial<Record<string, string>> = {
  pending: BEFORE_IT_RUNS,
  'pending-approval': BEFORE_IT_RUNS,
  paused: BEFORE_IT_RUNS,
  processing:
    'Add their bank details and they are paid automatically. Do not create this payroll again.',
};

type IMissingBankDetails = {
  /** The people in this payroll. */
  employeeIds: string[];
  /** Left out before the payroll is made. */
  status?: PayrollStatus;
};

/** Names the people in a payroll who have no bank account to be paid into. */
export const MissingBankDetails = ({
  employeeIds,
  status,
}: IMissingBankDetails) => {
  const canOpen = useAppSelector(({ administrator }) =>
    Util.canActivate([['Employee', 'read']], administrator),
  );
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    let current = true;
    $api.employee
      .getWithoutBankDetails()
      .then((found) => current && setPeople(found))
      // a payroll can still be made when this cannot be checked
      .catch(() => undefined);

    return () => {
      current = false;
    };
  }, []);

  const missing = people.filter(({ id }) => employeeIds.includes(id));
  const words = status ? WORDS[status] : NOT_MADE;
  if (!missing.length || !words) return null;
  const more = missing.length - SHOWN;

  return (
    <div className="hr-notice is-problem" role="status">
      <div>
        <p>
          {missing.length === 1
            ? '1 person has no bank details, so they cannot be paid yet.'
            : `${missing.length} people have no bank details, so they cannot be paid yet.`}{' '}
          {words}
        </p>
        <ul>
          {missing.slice(0, SHOWN).map(({ id, firstname, lastname }) => (
            <li key={id}>
              {canOpen ? (
                <Link href={`/employees/${id}`}>
                  <a className="onboarding-link">
                    {firstname} {lastname}
                  </a>
                </Link>
              ) : (
                `${firstname} ${lastname}`
              )}
            </li>
          ))}
          {more > 0 && <li>and {more} more</li>}
        </ul>
      </div>
    </div>
  );
};
