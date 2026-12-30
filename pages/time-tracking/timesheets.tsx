import { Drawer } from 'antd';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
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
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import {
  HrSection,
  TimeTrackingFrame,
} from '@/components/HrPage/hr-page.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TimesheetDetails } from '@/components/TimeTracking/timesheet-details.component';
import {
  linkedTimesheet,
  linkedWeek,
} from '@/components/TimeTracking/overtime.helpers';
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
  // M05-11: HR's email links to ?week=<Monday>&timesheet=<id>
  const { query } = useRouter();
  const [linked, setLinked] = useState<{ week: string; id?: string } | null>(
    null,
  );
  const [fromLink, setFromLink] = useState(false);
  const linkWeek = linkedWeek(query.week, dayOf(new Date()));
  const linkId = linkedTimesheet(query.timesheet);

  useEffect(() => {
    if (!enabled || !linkWeek) return;
    let isCurrent = true;
    // only while overtime is on; a bad or old link is ignored quietly
    const follow = async () => {
      try {
        await $api.timeTracking.getOvertimeSettings();
      } catch {
        return;
      }
      if (!isCurrent) return;
      setLinked({ week: linkWeek, id: linkId });
      setDate(linkWeek);
    };
    follow();

    return () => {
      isCurrent = false;
    };
  }, [enabled, linkWeek, linkId]);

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

  useEffect(() => {
    if (!linked || !shown || shown.week !== linked.week) return;
    const sheet = shown.timesheets.find(
      ({ id }) => !!linked.id && id === linked.id,
    );
    if (sheet) {
      setFromLink(true);
      setOpen(sheet);
    }
    setLinked(null);
  }, [linked, shown]);

  const close = () => {
    setOpen(null);
    setFromLink(false);
  };

  return (
    <DashboardLayout pageTitle="Weekly timesheets">
      <Head>
        <title>Weekly timesheets</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <TimeTrackingFrame tab="timesheets">
          <HrSection
            title={shown ? weekLabel(shown.week) : 'Loading the week'}
            aside={
              <div className="hr-row-actions is-beside">
                <button
                  type="button"
                  className="onboarding-link"
                  onClick={() => setDate(addDays(date, -7))}
                >
                  Week before
                </button>
                <button
                  type="button"
                  className="onboarding-link"
                  disabled={!shown || isThisWeek}
                  onClick={() => setDate(addDays(date, 7))}
                >
                  Week after
                </button>
              </div>
            }
          >
            <TableLayout>
              <TableV2 loading={!shown && !failed}>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th className="hr-table__wide">Handed in</th>
                    <th className="onboarding-table__action">Actions</th>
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
                      <td className="hr-table__wide">
                        {formatDay(sheet.submittedAt) || 'Not yet'}
                      </td>
                      <td className="onboarding-table__action">
                        {sheet.id && (
                          <button
                            type="button"
                            className="onboarding-link"
                            aria-label={`View ${personName(sheet.employee)}`}
                            onClick={() => {
                              setFromLink(false);
                              setOpen(sheet);
                            }}
                          >
                            View
                          </button>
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
              <TableEmptyState text="Nobody tracked time in this week" />
            )}
            {shown?.timesheets.some(({ status }) => status === 'submitted') && (
              <Link href="/approvals">
                <a className="onboarding-link time-tracking__waiting">
                  Decide the ones that are waiting
                </a>
              </Link>
            )}
          </HrSection>
          <Drawer
            visible={!!open}
            onClose={close}
            destroyOnClose
            placement="right"
            title={open ? personName(open.employee) : ''}
          >
            {open?.id && (
              <TimesheetDetails
                timesheetId={open.id}
                onReopened={canEdit ? reload : undefined}
                focusOvertime={fromLink}
              />
            )}
          </Drawer>
        </TimeTrackingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimesheetsPage, ['Employee', 'read']);
