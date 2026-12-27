import Link from 'next/link';
import { LeavePayWarning } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { LEAVE_PAY_PROBLEMS } from './leave-pay-problems';

interface PayrollPerson {
  id: string;
  firstname: string;
  lastname: string;
  netSalary: number;
  excludeFromTotals?: boolean;
}

interface LeavePayWarningsProps {
  /** what the server found */
  problems: LeavePayWarning[];
  /** who has unpaid leave in this payroll, by employee id */
  onUnpaidLeave: string[];
  /** the payroll as it is on the page now */
  people: PayrollPerson[];
  cycles: number;
  /** whose pay was changed on the page */
  changed: string[];
}

const nameOf = ({ firstname, lastname }: PayrollPerson) =>
  `${firstname} ${lastname}`;

/** Unpaid leave to look at before this payroll is made (M04-05). */
export const LeavePayWarnings = ({
  problems,
  onUnpaidLeave,
  people,
  cycles,
  changed,
}: LeavePayWarningsProps) => {
  const away = people.filter(
    ({ id, excludeFromTotals }) =>
      !excludeFromTotals && onUnpaidLeave.includes(id),
  );
  const belowZero = away.filter(({ netSalary }) => netSalary < 0);
  const known = new Set(belowZero.map(({ id }) => id));
  const warnings = [
    ...(cycles > 1 && away.length
      ? [
          {
            key: 'parts',
            text: `Each part of this payroll takes off the whole unpaid leave of ${away
              .map(nameOf)
              .join(', ')}. Pay the month in one part, or check their pay.`,
          },
        ]
      : []),
    ...belowZero.map((person) => ({
      key: `below:${person.id}`,
      text: `${nameOf(person)}: ${LEAVE_PAY_PROBLEMS.below_zero}`,
    })),
    ...away
      .filter(({ id }) => changed.includes(id))
      .map((person) => ({
        key: `changed:${person.id}`,
        text: `${nameOf(
          person,
        )}: you changed their pay here. What comes off for unpaid leave was worked out on their pay before. Change it on their employee page first.`,
      })),
    ...problems
      .filter(
        ({ problem, employee }) =>
          problem !== 'below_zero' || !known.has(employee?.id ?? ''),
      )
      .map(({ requestId, employee, problem }) => ({
        key: requestId,
        text: `${personName(employee)}: ${LEAVE_PAY_PROBLEMS[problem]}`,
      })),
  ];
  if (!warnings.length) return null;

  return (
    <section aria-label="Unpaid leave to check" role="alert">
      <p>
        <strong>Unpaid leave to check before you go on</strong>
      </p>
      <ul>
        {warnings.map(({ key, text }) => (
          <li key={key}>{text}</li>
        ))}
      </ul>
      <Link href="/leave">See leave</Link>
    </section>
  );
};
