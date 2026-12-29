import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { LeaveCalendarPage as CalendarPage } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import {
  Dropdown,
  IconButton,
  Pages,
  SearchBox,
  SkeletonRows,
  TableMessage,
} from '@/components/Controls';
import { Icon } from '@/components/Icon/icon.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import {
  LeaveMonth,
  LeaveMonthKey,
} from '@/components/Leave/leave-month.component';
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
  const [calendar, setCalendar] = useState<
    (CalendarPage & { from: string; page: number }) | null
  >(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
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
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [name, search]);

  useEffect(() => {
    if (!enabled) return undefined;
    // nothing is set once the page has closed
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getDepartments())
      .then((loaded) => isCurrent && setDepartments(loaded))
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for days that are no longer shown is dropped
    let isCurrent = true;
    setFailed(false);
    $api.leave
      .getCalendarPage({
        from,
        to,
        page,
        perPage,
        ...(department ? { department } : {}),
        ...(search ? { search } : {}),
      })
      .then((loaded) => {
        if (isCurrent) setCalendar({ ...loaded, from, page });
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
  }, [enabled, from, to, department, search, page, perPage, version]);

  const move = (step: 1 | -1) => {
    setPage(1);
    setAnchor((now) =>
      mode === 'month'
        ? `${monthBeside(now.slice(0, 7), step)}-01`
        : addDays(now, 7 * step),
    );
  };
  const unit = mode === 'month' ? 'Month' : 'Week';
  // the last answer stays on screen while the next page loads
  const shown = calendar?.from === from ? calendar : null;
  const loading = !failed && (!shown || shown.page !== page);
  const filtered = !!(department || search);
  const title =
    mode === 'month' ? monthLabel(from.slice(0, 7)) : rangeWords(from, to);
  const noun =
    mode === 'month'
      ? `people with leave in ${monthLabel(from.slice(0, 7)).split(' ')[0]}`
      : 'people with leave this week';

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
                primary
                onClick={() =>
                  NiceModal.show(RecordLeaveModal).then(() => {
                    toast.success('Leave recorded');
                    reload();
                  })
                }
              >
                <Icon name="plus" size={18} />
                Record leave
              </Button>
            )
          }
        >
          <div className="leave-tools is-calendar">
            <div className="leave-tools__move">
              <Button
                label="Go to today"
                onClick={() => {
                  setPage(1);
                  setAnchor(today);
                }}
              />
              <IconButton
                icon="chevron-left"
                bare
                label={`${unit} before`}
                onClick={() => move(-1)}
              />
              <h2 className="leave-tools__title">{title}</h2>
              <IconButton
                icon="chevron-right"
                bare
                label={`${unit} after`}
                onClick={() => move(1)}
              />
            </div>
            <Dropdown
              label="Show"
              hideLabel
              value={mode}
              options={[
                { value: 'month' as Mode, label: 'Month' },
                { value: 'week' as Mode, label: 'Week' },
              ]}
              onChange={(next) => {
                setMode(next);
                setPage(1);
              }}
            />
            <Dropdown
              label="Department"
              hideLabel
              value={department}
              options={[
                { value: '', label: 'All departments' },
                ...departments.map((one) => ({ value: one, label: one })),
              ]}
              onChange={(next) => {
                setDepartment(next);
                setPage(1);
              }}
            />
            <SearchBox
              placeholder="Find an employee"
              value={name}
              onChange={setName}
            />
          </div>
          {failed && (
            <TableMessage
              alert
              title="We could not load the calendar"
              text="Check your internet and try again."
              action={<Button label="Try again" onClick={reload} />}
            />
          )}
          {!failed && loading && !shown && (
            <div className="leave-month" role="status" aria-label="Loading">
              <table>
                <tbody>
                  <SkeletonRows rows={6} columns={8} />
                </tbody>
              </table>
            </div>
          )}
          {shown && !failed && (
            <>
              {shown.people.length === 0 ? (
                <TableMessage
                  title={filtered ? 'Nobody matches' : 'Nobody is away'}
                  text={
                    filtered
                      ? 'Nobody here has leave on these days.'
                      : `Nobody has leave this ${unit.toLowerCase()}.`
                  }
                  action={
                    filtered && (
                      <Button
                        label="Clear the filters"
                        onClick={() => {
                          setName('');
                          setSearch('');
                          setDepartment('');
                          setPage(1);
                        }}
                      />
                    )
                  }
                />
              ) : (
                <LeaveMonth
                  days={shown.days}
                  people={shown.people}
                  today={today}
                  label={`People with leave, ${title}`}
                />
              )}
              <Pages
                page={page}
                perPage={perPage}
                total={shown.total}
                noun={noun}
                nounOne={noun.replace('people', 'person')}
                onPage={setPage}
                onPerPage={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
              <LeaveMonthKey days={shown.days} />
            </>
          )}
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveCalendarPage, ['Employee', 'read']);
