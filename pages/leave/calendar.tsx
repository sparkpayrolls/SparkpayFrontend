import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { LeaveCalendar } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import { LeaveMonth } from '@/components/Leave/leave-month.component';
import {
  daysOfMonth,
  monthBeside,
  monthLabel,
  rangeWords,
} from '@/components/Leave/leave-request.helpers';
import { RecordLeaveModal } from '@/components/Leave/record-leave-form.component';
import {
  addDays,
  dayOf,
  mondayOf,
} from '@/components/TimeTracking/timesheet.helpers';

type Mode = 'month' | 'week';

const daysShown = (mode: Mode, anchor: string) => {
  if (mode === 'month') return daysOfMonth(anchor.slice(0, 7));
  const monday = mondayOf(anchor);

  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
};

/** Who is away in a month or a week (M04-04, rebuilt in M04-10). */
const LeaveCalendarPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const today = dayOf(new Date());
  const [mode, setMode] = useState<Mode>('month');
  const [anchor, setAnchor] = useState(today);
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [calendar, setCalendar] = useState<LeaveCalendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);
  const days = daysShown(mode, anchor);
  const from = days[0];
  const to = days[days.length - 1];

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = name.trim().length >= 2 ? name.trim() : '';
      if (next !== search) setSearch(next);
    }, 400);

    return () => clearTimeout(timer);
  }, [name, search]);

  useEffect(() => {
    if (!enabled) return;
    Promise.resolve()
      .then(() => $api.leave.getDepartments())
      .then(setDepartments)
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for days that are no longer shown is dropped
    let isCurrent = true;
    setFailed(false);
    setCalendar(null);
    $api.leave
      .getCalendar({
        from,
        to,
        ...(department ? { department } : {}),
        ...(search ? { search } : {}),
      })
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
  }, [enabled, from, to, department, search, version]);

  const move = (step: 1 | -1) =>
    setAnchor((now) =>
      mode === 'month'
        ? `${monthBeside(now.slice(0, 7), step)}-01`
        : addDays(now, 7 * step),
    );
  const unit = mode === 'month' ? 'Month' : 'Week';
  const shown = calendar?.from === from ? calendar : null;

  return (
    <DashboardLayout pageTitle="Leave calendar">
      <Head>
        <title>Leave calendar</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <LeaveFrame
          tab="calendar"
          action={
            canWrite && (
              <Button
                label="Record leave"
                primary
                onClick={() =>
                  NiceModal.show(RecordLeaveModal).then(() => {
                    toast.success('Leave recorded');
                    reload();
                  })
                }
              />
            )
          }
        >
          <div className="leave-tools is-calendar">
            <div className="leave-tools__move">
              <Button label="Today" onClick={() => setAnchor(today)} />
              <button
                type="button"
                className="leave-tools__arrow"
                aria-label={`${unit} before`}
                onClick={() => move(-1)}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <h2 className="leave-tools__title">
                {mode === 'month' ? monthLabel(from.slice(0, 7)) : rangeWords(from, to)}
              </h2>
              <button
                type="button"
                className="leave-tools__arrow"
                aria-label={`${unit} after`}
                onClick={() => move(1)}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
            <label className="leave-tools__select">
              <span className="sr-only">Show</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as Mode)}
              >
                <option value="month">Month</option>
                <option value="week">Week</option>
              </select>
            </label>
            <label className="leave-tools__select">
              <span className="sr-only">Department</span>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="">All departments</option>
                {departments.map((one) => (
                  <option key={one} value={one}>
                    {one}
                  </option>
                ))}
              </select>
            </label>
            <label className="leave-tools__search is-narrow">
              <span className="sr-only">Find an employee</span>
              <input
                type="search"
                placeholder="Find an employee"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </div>
          {!shown && !failed && <p role="status">Loading the calendar</p>}
          {!shown && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the calendar." />
              <Button label="Try again" onClick={reload} />
            </div>
          )}
          {shown?.leave.length === 0 && (
            <TableEmptyState
              text={
                department || search
                  ? 'Nobody here is away on these days'
                  : `Nobody is away this ${unit.toLowerCase()}`
              }
            />
          )}
          {!!shown?.leave.length && (
            <LeaveMonth days={days} calendar={shown} today={today} />
          )}
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveCalendarPage, ['Employee', 'read']);
