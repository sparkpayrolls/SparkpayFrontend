import { useCallback, useEffect, useRef, useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { OvertimeWeek } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import {
  dayStateWords,
  hoursAndAmount,
  hoursWords,
  HOW_WORDS,
  KIND_WORDS,
  OVERTIME_CLAIM_STATUSES,
} from './overtime.helpers';
import { naira } from '../Claims/claim.helpers';
import { HrNotice } from '../HrPage/hr-page.component';
import { dayLabel, duration } from './timesheet.helpers';

/**
 * M05-11: a week's hours as the approver sees them: worked, normal, extra,
 * where the time came from with the reason, and what each day's extra hours
 * became. Nothing shows while overtime is off for the company. `focus`
 * brings it into view once loaded (the link in HR's email).
 */
export const TimesheetOvertime = ({
  timesheetId,
  focus = false,
}: {
  timesheetId: string;
  focus?: boolean;
}) => {
  const [week, setWeek] = useState<OvertimeWeek | null>(null);
  const section = useRef<HTMLElement>(null);
  const [off, setOff] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setWeek(await $api.timeTracking.getTimesheetOvertime(timesheetId));
    } catch (thrown) {
      if (HttpError.parse(thrown).status === 404) {
        setOff(true);
        return;
      }
      setFailure(thrown);
    }
  }, [timesheetId]);

  useEffect(() => {
    load();
  }, [load]);

  const loaded = !!week;
  useEffect(() => {
    if (focus && loaded) section.current?.scrollIntoView?.({ block: 'start' });
  }, [focus, loaded]);

  if (off) return null;
  if (failure) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failure} title="Overtime not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!week) return <p role="status">Loading the overtime</p>;

  const days = week.days.filter(
    (day) => day.workedSeconds > 0 || day.extraSeconds > 0,
  );
  const shortfalls = week.shortfalls ?? [];
  const beforeTax = (hours: number, amountKobo: number | null) =>
    `${hoursAndAmount(hours, amountKobo)}${
      amountKobo !== null ? ' before tax' : ''
    }`;

  return (
    <section
      ref={section}
      aria-label="Overtime"
      className="timesheet flex flex-col gap-2"
    >
      <h3 className="timesheet__line">
        <span>Overtime</span>
      </h3>
      {/* an approved week shows what it claimed; claimHours is only what approving adds */}
      {week.claimedHours > 0 && (
        <p>{`Claimed: ${beforeTax(week.claimedHours, week.claimedAmountKobo)}`}</p>
      )}
      {week.claimHours > 0 && (
        <p>{`Approving this week adds ${beforeTax(
          week.claimHours,
          week.amountKobo,
        )}`}</p>
      )}
      {week.claimedHours <= 0 && week.claimHours <= 0 && (
        <p>No overtime claimed.</p>
      )}
      <p className="hr-hint">
        {`Normal hours: ${hoursWords(week.normalHours)} a day.`}
      </p>
      {shortfalls.length > 0 && (
        // HR is told; money is never taken back by itself
        <HrNotice tone="problem">
          {`Fewer hours than were already claimed: ${shortfalls
            .map(
              (row) =>
                `${dayLabel(row.date)}, ${hoursWords(
                  row.claimedHours,
                )} claimed, ${hoursWords(row.nowHours)} now`,
            )
            .join('; ')}. Nothing is taken back by itself. Check this with the employee.`}
        </HrNotice>
      )}
      {days.length === 0 ? (
        <p>No time this week.</p>
      ) : (
        <TableLayout>
          <TableV2>
            <thead>
              <tr>
                <th>Day</th>
                <th>Worked</th>
                <th>Normal</th>
                <th>Extra</th>
                <th>Overtime</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date}>
                  <td>
                    <span>{dayLabel(day.date)}</span>
                    <span className="onboarding-table__note">
                      {day.holiday
                        ? `${KIND_WORDS[day.kind]}: ${day.holiday}`
                        : KIND_WORDS[day.kind]}
                    </span>
                  </td>
                  <td>
                    {duration(day.workedSeconds)}
                    {day.time.map((piece) => (
                      <span
                        key={piece.entryId}
                        className="onboarding-table__note"
                      >
                        {`${piece.name || 'No name'}, ${duration(
                          piece.seconds,
                        )}: ${HOW_WORDS[piece.how]}${
                          piece.reasons.length
                            ? `. ${piece.reasons.join('. ')}`
                            : ''
                        }`}
                      </span>
                    ))}
                  </td>
                  <td>{duration(day.normalSeconds)}</td>
                  <td>{duration(day.extraSeconds)}</td>
                  <td>
                    <span>{dayStateWords(day)}</span>
                    {day.claimedHours > 0 && (
                      <span className="onboarding-table__note">
                        {`${hoursWords(day.claimedHours)} claimed${
                          day.claimedAmountKobo !== null
                            ? `, ${naira(day.claimedAmountKobo)}`
                            : ''
                        }`}
                      </span>
                    )}
                    {day.claimHours > 0 && (
                      <span className="onboarding-table__note">
                        {hoursAndAmount(day.claimHours, day.amountKobo)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableV2>
        </TableLayout>
      )}
      {week.claims.length > 0 && (
        <ul aria-label="Overtime claims" className="timesheet__entries">
          {week.claims.map((claim) => (
            <li key={claim.id}>
              <strong>{claim.name}</strong>{' '}
              <StatusChip {...OVERTIME_CLAIM_STATUSES[claim.status]} />
              {claim.amountKobo !== null && (
                <p>{`${naira(claim.amountKobo)} before tax`}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
