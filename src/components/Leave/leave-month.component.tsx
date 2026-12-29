import classNames from 'classnames';
import { ReactNode } from 'react';
import { LeaveCalendar } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import {
  datesText,
  initials,
  isoWeekday,
  LEAVE_STATUSES,
} from './leave-request.helpers';

type Entry = LeaveCalendar['leave'][number];

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Everybody away on some days: a row for each person, a column for each day,
 * a bar for each leave and the number away under each day (M04-04, rebuilt
 * in M04-10). On a phone it scrolls inside its own box; the names stay.
 */
export const LeaveMonth = ({
  days,
  calendar,
  today,
}: {
  /** Every day shown, in order: a month or a week */
  days: string[];
  calendar: LeaveCalendar;
  today: string;
}) => {
  const holidays = new Map(
    calendar.holidays.map(({ date, name }) => [date, name]),
  );
  const people = Array.from(
    new Map(calendar.leave.map(({ person }) => [person.id, person])).values(),
  ).sort((a, b) => personName(a).localeCompare(personName(b)));
  const isOff = (day: string) => !calendar.workDays.includes(isoWeekday(day));
  const dayClass = (day: string) =>
    classNames({
      'is-closed': isOff(day),
      'is-holiday': holidays.has(day),
      'is-today': day === today,
    });

  const cells = (theirs: Entry[]) => {
    const out: ReactNode[] = [];
    let index = 0;
    while (index < days.length) {
      const day = days[index];
      const leave = theirs.find(({ from, to }) => from <= day && day <= to);
      if (!leave) {
        out.push(<td key={day} className={dayClass(day)} />);
        index += 1;
      } else {
        let span = 1;
        while (
          index + span < days.length &&
          days[index + span] <= leave.to
        ) {
          span += 1;
        }
        out.push(
          <td key={day} colSpan={span} className="leave-month__bar-cell">
            <span
              className={classNames('leave-month__bar', {
                'is-waiting': leave.waiting,
                'is-away': !leave.waiting,
                'is-afternoon': leave.startsMidday && leave.from === day,
                'is-morning':
                  leave.endsMidday && leave.to === days[index + span - 1],
              })}
              title={`${leave.policyName}, ${datesText(leave)}`}
              aria-hidden="true"
            >
              {leave.policyName}
            </span>
          </td>,
        );
        index += span;
      }
    }

    return out;
  };

  return (
    <>
      <div
        className="leave-month"
        role="region"
        aria-label="Who is away"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Employee</th>
              {days.map((day) => (
                <th
                  key={day}
                  scope="col"
                  title={holidays.get(day)}
                  className={dayClass(day)}
                >
                  <span className="leave-month__weekday" aria-hidden="true">
                    {WEEKDAY_LETTERS[isoWeekday(day) - 1]}
                  </span>
                  {Number(day.slice(8))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((person) => {
              const theirs = calendar.leave.filter(
                (one) => one.person.id === person.id,
              );

              return (
                <tr key={person.id}>
                  <th scope="row">
                    <span className="leave-person">
                      <span className="leave-avatar" aria-hidden="true">
                        {initials(person)}
                      </span>
                      <span>
                        {personName(person)}
                        {person.department && (
                          <span className="leave-month__note">
                            {person.department}
                          </span>
                        )}
                        {theirs.map((one) => (
                          <span key={one.id} className="sr-only">
                            {`${datesText(one)}, ${one.policyName}${
                              one.waiting
                                ? ` (${LEAVE_STATUSES.pending.label})`
                                : ''
                            }`}
                          </span>
                        ))}
                      </span>
                    </span>
                  </th>
                  {cells(theirs)}
                </tr>
              );
            })}
          </tbody>
          {calendar.awayCount && (
            <tfoot>
              <tr>
                <th scope="row">Approved, away</th>
                {days.map((day) => (
                  <td key={day} className={dayClass(day)}>
                    {calendar.awayCount?.[day] || ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <ul className="leave-month__key" aria-label="What the colours mean">
        <li className="is-away">Approved</li>
        <li className="is-waiting">Waiting</li>
        {calendar.holidays
          .filter(({ date }) => days.includes(date))
          .map(({ date, name }) => (
            <li key={date} className="is-holiday">
              {`Holiday: ${name} (${Number(date.slice(8))})`}
            </li>
          ))}
        <li className="is-closed">Not a work day</li>
      </ul>
    </>
  );
};
