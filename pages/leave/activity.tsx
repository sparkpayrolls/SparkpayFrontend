import { Drawer } from 'antd';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  LeaveActivityAction,
  LeaveActivityFilters,
  LeaveActivityLine,
} from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import {
  Dropdown,
  IconButton,
  Pages,
  SkeletonRows,
  TableMessage,
} from '@/components/Controls';
import { EmployeeSelect } from '@/components/EmploymentProfile/employee-select.component';
import { DayInput } from '@/components/Input/day-input.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import { LeaveReview } from '@/components/Leave/leave-review.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

type View = 'loading' | 'ready' | 'failed' | 'denied' | 'off';

type Filters = {
  employeeId: string;
  actorId: string;
  action: LeaveActivityAction | '';
  from: string;
  to: string;
};

const NO_FILTERS: Filters = {
  employeeId: '',
  actorId: '',
  action: '',
  from: '',
  to: '',
};

/** The words a refusal of one filter gets, kept on the page. */
const FILTER_REFUSALS = [
  /^employee not found$/,
  /^person not found$/,
  /^from must be on or before to$/,
];

/**
 * Everything that happened in leave, newest first (M04-14): who asked,
 * approved, changed, reminded, uploaded or opened what. Read from the HR
 * change history; each line is a sentence, never raw data.
 */
const LeaveActivityPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const allowed = Util.canActivate([['Employee', 'read']], administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  // M04-12: the leave allowance is pay
  const canSeePay = Util.canActivate([['Payroll', 'read']], administrator);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [choices, setChoices] = useState<LeaveActivityFilters | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [lines, setLines] = useState<LeaveActivityLine[]>([]);
  const [total, setTotal] = useState(0);
  const [view, setView] = useState<View>('loading');
  const [problem, setProblem] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);
  // a start after the end is not sent
  const datesWrong = !!(filters.from && filters.to && filters.from > filters.to);
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    if (!enabled || !allowed || datesWrong) return undefined;
    let isCurrent = true;
    setView('loading');
    setProblem('');
    Promise.resolve()
      .then(() =>
        $api.leave.getActivity({
          ...JSON.parse(filterKey),
          page,
          limit: perPage,
        }),
      )
      .then((loaded) => {
        if (!isCurrent) return;
        setLines(loaded.lines);
        setTotal(loaded.total);
        setView('ready');
      })
      .catch((error) => {
        if (!isCurrent) return;
        const parsed = HttpError.parse(error);
        const raw = (parsed.rawMessage || '').trim().toLowerCase();
        setLines([]);
        if (parsed.status === 403) {
          setView('denied');
        } else if (
          parsed.status === 404 &&
          !FILTER_REFUSALS.some((pattern) => pattern.test(raw))
        ) {
          // the server's switch for this company is off
          setView('off');
        } else {
          setProblem(parsed.message);
          setView('failed');
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, allowed, datesWrong, filterKey, page, perPage, version]);

  // what happened and who did it; the lists fail quietly
  useEffect(() => {
    if (!enabled || !allowed) return undefined;
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getActivityFilters())
      .then((loaded) => isCurrent && setChoices(loaded || null))
      .catch(() => isCurrent && setChoices(null));

    return () => {
      isCurrent = false;
    };
  }, [enabled, allowed]);

  const filterBy =
    <K extends keyof Filters>(key: K) =>
    (value: Filters[K]) => {
      setFilters((now) => ({ ...now, [key]: value }));
      setPage(1);
    };
  const clearFilters = () => {
    setFilters(NO_FILTERS);
    setPage(1);
  };

  const filtered = Object.values(filters).some(Boolean);
  const ready = view === 'ready';
  const showsTable = view === 'loading' || (ready && lines.length > 0);

  return (
    <DashboardLayout pageTitle="Leave activity">
      <Head>
        <title>Leave activity</title>
      </Head>
      {!enabled || view === 'off' ? (
        <FeatureOff />
      ) : (
        <LeaveFrame tab="activity">
          {!allowed || view === 'denied' ? (
            <TableMessage
              title="You cannot see leave activity"
              text="It is for admins who can see employees. Ask an owner of your organisation for access."
            />
          ) : (
            <>
              <div className="leave-tools leave-activity__tools">
                <h2 className="leave-tools__count" aria-live="polite">
                  {view === 'loading' && !datesWrong && 'Loading'}
                  {(view === 'failed' || datesWrong) && 'Activity'}
                  {ready &&
                    !datesWrong &&
                    `${total} ${total === 1 ? 'event' : 'events'}`}
                </h2>
                <div className="leave-activity__employee">
                  <EmployeeSelect
                    label="Employee"
                    placeholder="Any employee"
                    allowClear
                    value={filters.employeeId}
                    onChange={filterBy('employeeId')}
                  />
                </div>
                <Dropdown
                  label="Who did it"
                  hideLabel
                  value={filters.actorId}
                  options={[
                    { value: '', label: 'Anyone' },
                    ...(choices?.actors || []).map((one) => ({
                      value: one.id,
                      label: one.name,
                    })),
                    { value: 'sparkpay', label: 'SparkPay' },
                  ].filter(
                    (one, index, all) =>
                      all.findIndex(({ value }) => value === one.value) ===
                      index,
                  )}
                  onChange={filterBy('actorId')}
                />
                <Dropdown<LeaveActivityAction | ''>
                  label="What happened"
                  hideLabel
                  value={filters.action}
                  options={[
                    { value: '', label: 'Everything' },
                    ...(choices?.actions || []).map((one) => ({
                      value: one.key,
                      label: one.label,
                    })),
                  ]}
                  onChange={filterBy('action')}
                  alignRight
                />
                <div className="leave-activity__date">
                  <label htmlFor="leave-activity-from" className="sr-only">
                    From
                  </label>
                  <DayInput
                    id="leave-activity-from"
                    placeholder="From"
                    value={filters.from}
                    onChange={filterBy('from')}
                  />
                </div>
                <div className="leave-activity__date">
                  <label htmlFor="leave-activity-to" className="sr-only">
                    To
                  </label>
                  <DayInput
                    id="leave-activity-to"
                    placeholder="To"
                    value={filters.to}
                    hasProblem={datesWrong}
                    aria-describedby={
                      datesWrong ? 'leave-activity-dates' : undefined
                    }
                    onChange={filterBy('to')}
                  />
                </div>
              </div>
              {datesWrong && (
                <p
                  id="leave-activity-dates"
                  className="text__danger"
                  role="alert"
                >
                  Choose a start date on or before the end date.
                </p>
              )}
              {!datesWrong && view === 'failed' && (
                <TableMessage
                  alert
                  title="This list did not load"
                  text={problem || 'Check your internet and try again.'}
                  action={
                    <div className="leave__actions">
                      <Button label="Try again" onClick={reload} />
                      {filtered && (
                        <Button
                          label="Clear the filters"
                          onClick={clearFilters}
                        />
                      )}
                    </div>
                  }
                />
              )}
              {!datesWrong && ready && lines.length === 0 && filtered && (
                <TableMessage
                  title="Nobody matches"
                  text="Nothing happened in leave that matches these filters."
                  action={
                    <Button label="Clear the filters" onClick={clearFilters} />
                  }
                />
              )}
              {!datesWrong && ready && lines.length === 0 && !filtered && (
                <TableMessage
                  title="Nothing here yet"
                  text="When someone asks for leave, decides, changes or uploads something, it shows here."
                />
              )}
              {!datesWrong && showsTable && (
                <TableLayout>
                  <TableV2
                    className="leave-activity"
                    aria-busy={view === 'loading'}
                  >
                    <thead>
                      <tr>
                        <th>What happened</th>
                        <th>Who did it</th>
                        <th>When</th>
                        <th className="onboarding-table__action">
                          <span className="sr-only">Open</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {view === 'loading' && (
                        <SkeletonRows rows={6} columns={4} />
                      )}
                      {ready &&
                        lines.map((line, index) => (
                          <tr key={`${line.at} ${index}`}>
                            <td>
                              <span className="leave-activity__sentence">
                                {line.sentence}
                              </span>
                              {(line.employee || line.leaveType) && (
                                <span className="onboarding-table__note">
                                  {[line.employee?.name, line.leaveType]
                                    .filter(Boolean)
                                    .join(', ')}
                                </span>
                              )}
                            </td>
                            <td className="leave-activity__who">
                              <span className="leave-activity__by">By </span>
                              {line.actor.name}
                            </td>
                            <td className="leave-activity__when">
                              <time dateTime={line.at}>{line.when}</time>
                            </td>
                            <td className="onboarding-table__action">
                              {line.requestId && (
                                <IconButton
                                  icon="chevron-right"
                                  bare
                                  label="Open the request"
                                  onClick={() => setOpen(line.requestId)}
                                />
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </TableV2>
                </TableLayout>
              )}
              {!datesWrong && ready && (
                <Pages
                  page={page}
                  perPage={perPage}
                  total={total}
                  noun="events"
                  nounOne="event"
                  onPage={setPage}
                  onPerPage={(next) => {
                    setPerPage(next);
                    setPage(1);
                  }}
                />
              )}
              <Drawer
                visible={!!open}
                onClose={() => setOpen(null)}
                destroyOnClose
                placement="right"
                width="min(520px, 100%)"
                className="leave-drawer"
                title="Leave"
              >
                {open && (
                  <LeaveReview
                    requestId={open}
                    canWrite={canWrite}
                    canSeePay={canSeePay}
                    onChanged={reload}
                  />
                )}
              </Drawer>
            </>
          )}
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveActivityPage, ['Employee', 'read']);
