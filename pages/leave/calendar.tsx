import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { LeaveCalendar } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrSection, LeaveFrame } from '@/components/HrPage/hr-page.component';
import { LeaveMonth } from '@/components/Leave/leave-month.component';
import {
  daysOfMonth,
  monthBeside,
  monthLabel,
} from '@/components/Leave/leave-request.helpers';
import { dayOf } from '@/components/TimeTracking/timesheet.helpers';

/** Who is away in a month (M04-04). */
const LeaveCalendarPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const [month, setMonth] = useState(() => dayOf(new Date()).slice(0, 7));
  const [calendar, setCalendar] = useState<LeaveCalendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a month that is no longer shown is dropped
    let isCurrent = true;
    const days = daysOfMonth(month);
    setFailed(false);
    $api.leave
      .getCalendar({ from: days[0], to: days[days.length - 1] })
      .then((loaded) => {
        if (isCurrent) setCalendar(loaded);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          setSwitchedOff(true);
          return;
        }
        setFailed(true);
        notifyError(error, 'Calendar not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, month, version]);

  const shown = calendar?.from.startsWith(month) ? calendar : null;

  return (
    <DashboardLayout pageTitle="Leave calendar">
      <Head>
        <title>Leave calendar</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <LeaveFrame tab="calendar">
          <HrSection
            title={monthLabel(month)}
            aside={
              <div className="hr-row-actions is-beside">
                <button
                  type="button"
                  className="onboarding-link"
                  onClick={() => setMonth(monthBeside(month, -1))}
                >
                  Month before
                </button>
                <button
                  type="button"
                  className="onboarding-link"
                  onClick={() => setMonth(monthBeside(month, 1))}
                >
                  Month after
                </button>
              </div>
            }
          >
            {!shown && !failed && <p role="status">Loading the calendar</p>}
            {!shown && failed && (
              <div className="flex flex-col items-center gap-2">
                <TableEmptyState text="We could not load the calendar." />
                <Button label="Try again" onClick={reload} />
              </div>
            )}
            {shown?.leave.length === 0 && (
              <TableEmptyState text="Nobody is away this month" />
            )}
            {!!shown?.leave.length && (
              <LeaveMonth month={month} calendar={shown} />
            )}
          </HrSection>
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveCalendarPage, ['Employee', 'read']);
