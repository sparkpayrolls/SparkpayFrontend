import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { EmployeeTimesheet } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { TimesheetOvertime } from './timesheet-overtime.component';
import {
  dayLabel,
  duration,
  isOnDay,
  markOf,
  summaryOf,
  weekLabel,
} from './timesheet.helpers';

interface TimesheetDetailsProps {
  timesheetId: string;
  /** set where an approved week may be reopened */
  onReopened?: () => void;
  /** M05-11: bring the overtime into view (the link in HR's email) */
  focusOvertime?: boolean;
}

/** One employee's week, day by day (M05-09). */
export const TimesheetDetails = ({
  timesheetId,
  onReopened,
  focusOvertime = false,
}: TimesheetDetailsProps) => {
  const [sheet, setSheet] = useState<EmployeeTimesheet | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [reason, setReason] = useState('');
  const [missingReason, setMissingReason] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setSheet(await $api.timeTracking.getTimesheet(timesheetId));
    } catch (thrown) {
      setFailure(thrown);
    }
  }, [timesheetId]);

  useEffect(() => {
    load();
  }, [load]);

  const reopen = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMissingReason(!reason.trim());
    if (!reason.trim()) return;
    setSaving(true);
    try {
      setSheet(
        await $api.timeTracking.reopenTimesheet(timesheetId, reason.trim()),
      );
      toast.success('Week reopened');
      onReopened?.();
    } catch (thrown) {
      setError(thrown);
    } finally {
      setSaving(false);
    }
  };

  if (!sheet) {
    return (
      <div>
        <FormError error={failure} title="Timesheet not loaded" />
        {failure ? (
          <Button label="Try again" onClick={load} />
        ) : (
          <p role="status">Loading the timesheet</p>
        )}
      </div>
    );
  }

  return (
    <section aria-label="Timesheet" className="timesheet">
      <h3 className="timesheet__line">
        <span>{weekLabel(sheet.week)}</span>
        <span>{duration(sheet.totalSeconds)}</span>
      </h3>
      {sheet.comment && <p>&ldquo;{sheet.comment}&rdquo;</p>}
      {sheet.days
        .filter(({ seconds }) => seconds > 0)
        .map(({ date, seconds }) => (
          <div key={date}>
            <h4 className="timesheet__line timesheet__line--day">
              <span>{dayLabel(date)}</span>
              <span>{duration(seconds)}</span>
            </h4>
            <ul className="timesheet__entries">
              {sheet.entries
                .filter((entry) => isOnDay(entry, date))
                .map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.name || 'No name'}</strong>
                    <p>{summaryOf(entry)}</p>
                    {markOf(entry) && <p>{markOf(entry)}</p>}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      <TimesheetOvertime timesheetId={timesheetId} focus={focusOvertime} />
      {onReopened && sheet.status === 'approved' && (
        <form onSubmit={reopen} className="onboarding-fields">
          <label className="ask-hr__field">
            Why does this week need to change?
            <textarea
              className="hr-text"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          {missingReason && (
            <p role="alert" className="text__danger">
              Say why, so the employee knows what to change.
            </p>
          )}
          <FormError error={error} title="Week not reopened" />
          <Button label="Reopen this week" type="submit" disabled={saving} />
        </form>
      )}
    </section>
  );
};
