import classNames from 'classnames';
import { ReactNode } from 'react';
import {
  LeaveCalendarDay,
  LeaveCalendarEntry,
  LeaveCalendarPerson,
} from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import {
  datesText,
  initials,
  isoWeekday,
  LEAVE_STATUSES,
} from './leave-request.helpers';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Everybody away on some days: a row for each person, a column for each day,
 * a bar for each leave (M04-04, rebuilt in M04-10, redrawn 29 December 2026).
 * Under the dates, "People away" counts everyone in the filter with approved
 * leave, not only this page. The dates, the count and the names stay in view
 * while the box scrolls.
 */
export const LeaveMonth = ({
  days,
  people,
  today,
  label,
}: {
  /** Every day shown, in order: a month or a week */
  days: LeaveCalendarDay[];
  people: LeaveCalendarPerson[];
  today: string;
  /** Names the scrolling box, such as "People with leave in January 2027" */
  label: string;
}) => {
  const dates = days.map(({ date }) => date);
  const dayClass = (day: LeaveCalendarDay) =>
    classNames({
      'is-closed': !day.workDay,
      'is-holiday': !!day.holiday,
      'is-today': day.date === today,
    });

  const cells = (theirs: LeaveCalendarEntry[]) => {
    const out: ReactNode[] = [];
    let index = 0;
    while (index < days.length) {
      const day = days[index];
      const leave = theirs.find(
        ({ from, to }) => from <= day.date && day.date <= to,
      );
      if (!leave) {
        out.push(<td key={day.date} className={dayClass(day)} />);
        index += 1;
      } else {
        let span = 1;
        while (index + span < days.length && dates[index + span] <= leave.to) {
          span += 1;
        }
        const waiting = leave.status === 'pending';
        out.push(
          <td key={day.date} colSpan={span} className="leave-month__bar-cell">
            <span
              className={classNames('leave-month__bar', {
                'is-waiting': waiting,
                'is-away': !waiting,
                'is-afternoon': leave.startsMidday && leave.from === day.date,
                'is-morning':
                  leave.endsMidday && leave.to === dates[index + span - 1],
              })}
              title={`${leave.label}, ${datesText(leave)}${
                waiting ? ', waiting for approval' : ''
              }`}
              aria-hidden="true"
            >
              {leave.label}
            </span>
          </td>,
        );
        index += span;
      }
    }

    return out;
  };

  return (
    <div
        className="leave-month"
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        {/* every day column the same width, so bars span exact days and the
            last day is never cut off (fixed layout reads these widths) */}
        <table
          className={classNames({ 'is-week': days.length <= 7 })}
          style={{ minWidth: `calc(var(--leave-names) + ${days.length} * var(--leave-day))` }}
        >
          <colgroup>
            <col className="leave-month__names-col" />
            {days.map((day) => (
              <col key={day.date} className="leave-month__day-col" />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Employee</th>
              {days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  title={day.holiday}
                  className={dayClass(day)}
                >
                  <span className="leave-month__weekday" aria-hidden="true">
                    {WEEKDAY_LETTERS[isoWeekday(day.date) - 1]}
                  </span>
                  <span className="leave-month__date">
                    {Number(day.date.slice(8))}
                  </span>
                </th>
              ))}
            </tr>
            <tr className="leave-month__away">
              <th scope="row">
                People away
                <span className="leave-month__note">Approved only</span>
              </th>
              {days.map((day) => (
                <td key={day.date} className={dayClass(day)}>
                  {day.awayApproved || ''}
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map(({ employee, entries }) => (
              <tr key={employee.id}>
                <th scope="row">
                  <span className="leave-person">
                    <span className="leave-avatar" aria-hidden="true">
                      {initials(employee)}
                    </span>
                    <span>
                      {personName(employee)}
                      {employee.department && (
                        <span className="leave-month__note">
                          {employee.department}
                        </span>
                      )}
                      {entries.map((one) => (
                        <span key={one.id} className="sr-only">
                          {`${datesText(one)}, ${one.label}${
                            one.status === 'pending'
                              ? ` (${LEAVE_STATUSES.pending.label})`
                              : ''
                          }`}
                        </span>
                      ))}
                    </span>
                  </span>
                </th>
                {cells(entries)}
              </tr>
            ))}
          </tbody>
        </table>
    </div>
  );
};

/** What the colours mean, under the pages. */
export const LeaveMonthKey = ({ days }: { days: LeaveCalendarDay[] }) => (
  <ul className="leave-month__key" aria-label="What the colours mean">
    <li className="is-away">Approved</li>
    <li className="is-waiting">Waiting for approval</li>
    {days
      .filter((day) => day.holiday)
      .map((day) => (
        <li key={day.date} className="is-holiday">
          {`Holiday: ${day.holiday}`}
        </li>
      ))}
    <li className="is-closed">Not a work day</li>
  </ul>
);
