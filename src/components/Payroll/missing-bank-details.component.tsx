import Link from 'next/link';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Employee } from 'src/api/types';

type Person = Pick<Employee, 'id' | 'firstname' | 'lastname'>;

const SHOWN = 5;

type IMissingBankDetails = {
  /** The people in this payroll. */
  employeeIds: string[];
  /** True once the payroll is made, and these people still wait for it. */
  isMade?: boolean;
};

/** Names the people in a payroll who have no bank account to be paid into. */
export const MissingBankDetails = ({
  employeeIds,
  isMade,
}: IMissingBankDetails) => {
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
  if (!missing.length) return null;
  const more = missing.length - SHOWN;

  return (
    <div className="hr-notice is-problem" role="status">
      <div>
        <p>
          {missing.length === 1
            ? '1 person has no bank details, so they cannot be paid yet.'
            : `${missing.length} people have no bank details, so they cannot be paid yet.`}{' '}
          {isMade
            ? 'Add their bank details and they are paid automatically. Do not create this payroll again.'
            : 'Your wallet is still charged for them. Add their bank details first, or leave them out.'}
        </p>
        <ul>
          {missing.slice(0, SHOWN).map(({ id, firstname, lastname }) => (
            <li key={id}>
              <Link href={`/employees/${id}`}>
                <a className="onboarding-link">
                  {firstname} {lastname}
                </a>
              </Link>
            </li>
          ))}
          {more > 0 && <li>and {more} more</li>}
        </ul>
      </div>
    </div>
  );
};
