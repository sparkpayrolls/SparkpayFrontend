import { Drawer } from 'antd';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { TimesheetWeek } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import {
  formatDate,
  personName,
} from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TimesheetDetails } from '@/components/TimeTracking/timesheet-details.component';
import {
  addDays,
  dayOf,
  duration,
  TIMESHEET_STATUSES,
  weekLabel,
} from '@/components/TimeTracking/timesheet.helpers';

const TimesheetsPage: NextPage = () => {
  const enabled = isFeatureOn('timeTracking');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  // last week: the one people are handing in
  const [date, setDate] = useState(() => addDays(dayOf(new Date()), -7));
  const [data, setData] = useState<TimesheetWeek | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<TimesheetWeek['timesheets'][number] | null>(
    null,
  );
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) return;
    // an answer for a week that is no longer shown is dropped
    let isCurrent = true;
    setFailed(false);
    $api.timeTracking
      .getTimesheets(date)
      .then((loaded) => {
        if (isCurrent) setData(loaded);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          setSwitchedOff(true);
          return;
        }
        setFailed(true);
        notifyError(error, 'Timesheets not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, date, version]);

  // the week before stays out of sight while the next one loads
  const shown =
    data && data.week <= date && date <= addDays(data.week, 6) ? data : null;
  const isThisWeek = !!shown && dayOf(new Date()) <= addDays(shown.week, 6);

  return (
    <DashboardLayout pageTitle="Weekly timesheets">
      <Head>
        <title>Weekly timesheets</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <div className="ask-hr">
          <Link href="/time-tracking">
            <a className="ask-hr__link">Back to projects</a>
          </Link>
          <p>
            Everyone who tracked time in the week. Decide the ones that are
            waiting in{' '}
            <Link href="/approvals">
              <a className="ask-hr__link">Approvals</a>
            </Link>
            .
          </p>
          <div className="ask-hr__filters">
            <Button
              label="Week before"
              onClick={() => setDate(addDays(date, -7))}
            />
            <Button
              label="Week after"
              disabled={!shown || isThisWeek}
              onClick={() => setDate(addDays(date, 7))}
            />
          </div>
          <TableLayout title={shown ? weekLabel(shown.week) : 'Timesheets'}>
            <TableV2 loading={!shown && !failed}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Handed in</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown?.timesheets.map((sheet) => (
                  <tr key={sheet.employee.id}>
                    <td>{personName(sheet.employee)}</td>
                    <td>{duration(sheet.totalSeconds)}</td>
                    <td>
                      <StatusChip {...TIMESHEET_STATUSES[sheet.status]} />
                    </td>
                    <td>{formatDate(sheet.submittedAt) || '-'}</td>
                    <td>
                      {sheet.id && (
                        <Button
                          label="View"
                          aria-label={`View ${personName(sheet.employee)}`}
                          onClick={() => setOpen(sheet)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the timesheets." />
              <Button label="Try again" onClick={reload} />
            </div>
          )}
          {!failed && shown?.timesheets.length === 0 && (
            <TableEmptyState text="Nobody tracked time in this week." />
          )}
          <Drawer
            visible={!!open}
            onClose={() => setOpen(null)}
            destroyOnClose
            placement="right"
            title={open ? personName(open.employee) : ''}
          >
            {open?.id && (
              <TimesheetDetails
                timesheetId={open.id}
                onReopened={canEdit ? reload : undefined}
              />
            )}
          </Drawer>
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimesheetsPage, ['Employee', 'read']);
