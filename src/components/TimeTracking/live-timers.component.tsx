import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LiveTimers as Live } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { TableEmptyState } from '../EmptyState/table-emptystate.component';
import { HrSection } from '../HrPage/hr-page.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import { clockTime, dayOf, duration, projectName } from './timesheet.helpers';

export const LIVE_REFRESH_MS = 30_000;

/** Who has a timer on now. Keeps itself fresh while the page is open. */
export const LiveTimers = () => {
  const [timers, setTimers] = useState<Live['timers'] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      $api.timeTracking
        .getLive()
        .then((live) => {
          if (!isCurrent) return;
          setTimers(live.timers);
          setFailed(false);
        })
        // the next refresh tries again
        .catch(() => isCurrent && setFailed(true));
    };
    refresh();
    const interval = setInterval(refresh, LIVE_REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      isCurrent = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const today = dayOf(new Date());

  return (
    <HrSection title="Working now">
      <TableLayout>
        <TableV2 loading={!timers && !failed}>
          <thead>
            <tr>
              <th>Employee</th>
              <th className="hr-table__wide">Work</th>
              <th>Timer</th>
              <th className="hr-table__wide">Started</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {timers?.map((timer) => (
              <tr key={timer.employee.id}>
                <td>{personName(timer.employee)}</td>
                <td className="hr-table__wide">
                  {timer.name || 'No name yet'}
                  {timer.project && (
                    <span className="onboarding-table__note">
                      {projectName(timer.project)}
                    </span>
                  )}
                </td>
                <td>
                  {timer.status === 'running' ? (
                    <StatusChip status="active" label="On" />
                  ) : (
                    <StatusChip status="pending" label="Paused" />
                  )}
                </td>
                <td className="hr-table__wide">
                  {clockTime(timer.startedAt)}
                  {dayOf(timer.startedAt) !== today && ' (an earlier day)'}
                </td>
                <td>{duration(timer.workedSeconds)}</td>
              </tr>
            ))}
          </tbody>
        </TableV2>
      </TableLayout>
      {failed && (
        <p role="status" className="hr-hint">
          We could not refresh who is working now. We will keep trying.
        </p>
      )}
      {timers?.length === 0 && (
        <TableEmptyState text="Nobody has a timer on right now" />
      )}
    </HrSection>
  );
};
