import classNames from 'classnames';
import { LeaveCalendar } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import {
  datesText,
  daysOfMonth,
  isoWeekday,
  LEAVE_STATUSES,
} from './leave-request.helpers';

/** Everybody away in a month: a row for each person, a column for each day. */
export const LeaveMonth = ({
  month,
  calendar,
}: {
  month: string;
  calendar: LeaveCalendar;
}) => {
  const days = daysOfMonth(month);
  const holidays = new Map(
    calendar.holidays.map(({ date, name }) => [date, name]),
  );
  const people = Array.from(
    new Map(calendar.leave.map(({ person }) => [person.id, person])).values(),
  ).sort((a, b) => personName(a).localeCompare(personName(b)));
  const isClosed = (day: string) =>
    holidays.has(day) || !calendar.workDays.includes(isoWeekday(day));

  return (
    <>
      <div
        className="leave-month"
        role="region"
        aria-label="Month"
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
                  className={classNames({ 'is-closed': isClosed(day) })}
                >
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
                    {personName(person)}
                    {theirs.map((one) => (
                      <span key={one.id}>
                        {`${datesText(one)}, ${one.policyName}${
                          one.waiting ? ` (${LEAVE_STATUSES.pending.label})` : ''
                        }`}
                      </span>
                    ))}
                  </th>
                  {days.map((day) => {
                    const away = theirs.find(
                      ({ from, to }) => from <= day && day <= to,
                    );

                    return (
                      <td
                        key={day}
                        aria-hidden="true"
                        className={classNames({
                          'is-closed': isClosed(day),
                          'is-away': away && !away.waiting,
                          'is-waiting': away?.waiting,
                          'is-afternoon':
                            away?.startsMidday && away.from === day,
                          'is-morning': away?.endsMidday && away.to === day,
                        })}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="leave-month__key" aria-label="What the colours mean">
        <li className="is-away">Approved</li>
        <li className="is-waiting">Waiting</li>
        <li className="is-closed">Not a work day</li>
      </ul>
      {calendar.holidays.length > 0 && (
        <p className="hr-hint">
          {`Holidays: ${calendar.holidays
            .map(({ date, name }) => `${name} (${Number(date.slice(8))})`)
            .join(', ')}`}
        </p>
      )}
    </>
  );
};
