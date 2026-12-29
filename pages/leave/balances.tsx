import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  EmployeeLeaveBalances,
  LeaveBalance,
  LeaveBalanceSummary,
  LeaveType,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import { AdjustAnyBalanceModal } from '@/components/Leave/adjust-balance-form.component';
import { BalanceHistoryModal } from '@/components/Leave/balance-history.component';
import {
  countDays,
  nairaWhole,
} from '@/components/Leave/leave-request.helpers';
import { LeaveAvatar } from '@/components/Leave/leave-review.component';
import { LeaveUploadModal } from '@/components/Leave/leave-upload-modal.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { dayOf } from '@/components/TimeTracking/timesheet.helpers';

const thisYear = () => Number(dayOf(new Date()).slice(0, 4));

/** Every day of the year: given, carried over and adjusted, less lapsed. */
const totalOf = (balance: LeaveBalance) =>
  balance.total ??
  balance.earned + balance.carriedOver + balance.adjusted - balance.lapsed;
const usedOf = (balance: LeaveBalance) =>
  balance.used ?? balance.approved + balance.pending;

/** "3 of 20" for the first balance of a type, or a dash. */
const leftOf = (balances: LeaveBalance[], type: LeaveType) => {
  const balance = balances.find((one) => one.type === type);

  return balance ? `${balance.available} of ${totalOf(balance)}` : '-';
};

/** One balance, as the open row shows it. */
const BalanceCard = ({ balance }: { balance: LeaveBalance }) => {
  const total = totalOf(balance);
  const used = usedOf(balance);
  const share = total > 0 ? Math.min(100, Math.max(0, (used / total) * 100)) : 0;

  return (
    <div className="leave-balance">
      <p>{balance.name}</p>
      <p className="leave-balance__left">{`${countDays(balance.available)} left`}</p>
      <div
        className="leave-balance__bar"
        role="img"
        aria-label={`${used} used of ${total}`}
      >
        <span style={{ width: `${share}%` }} />
      </div>
      <p className="leave__hint">{`${used} used of ${total}`}</p>
    </div>
  );
};

/** How much leave everybody has left (M04-02, rebuilt in M04-10). */
const LeaveBalancesPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [year, setYear] = useState(thisYear);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState<string[]>([]);
  const [page, setPage] = useState<Record<string, unknown>>({});
  const [people, setPeople] = useState<EmployeeLeaveBalances[]>([]);
  const [summary, setSummary] = useState<LeaveBalanceSummary | null>(null);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [view, setView] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    // wait until they stop typing
    const timer = setTimeout(() => {
      if (name.trim() === search) return;
      setSearch(name.trim());
      setPage({ page: 1 });
    }, 400);

    return () => clearTimeout(timer);
  }, [name, search]);

  const filters = {
    year,
    ...(search ? { search } : {}),
    ...(department ? { department } : {}),
  };
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let isCurrent = true;
    setView('loading');
    $api.leave
      .getBalances({ ...page, ...JSON.parse(filterKey) })
      .then((res) => {
        if (!isCurrent) return;
        setPeople(res.data);
        setMeta(res.meta);
        setView('ready');
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          setView('off');
          return;
        }
        setPeople([]);
        setView('failed');
        notifyError(error, 'Balances not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, filterKey, page, version]);

  // the cards help; they fail quietly
  useEffect(() => {
    if (!enabled) return undefined;
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getBalanceSummary(JSON.parse(filterKey)))
      .then((loaded) => isCurrent && setSummary(loaded))
      .catch(() => isCurrent && setSummary(null));

    return () => {
      isCurrent = false;
    };
  }, [enabled, filterKey, version]);

  useEffect(() => {
    if (!enabled) return;
    Promise.resolve()
      .then(() => $api.leave.getDepartments())
      .then(setDepartments)
      .catch(() => {});
  }, [enabled]);

  const download = async () => {
    setExporting(true);
    try {
      saveCsv(await $api.leave.exportBalances(JSON.parse(filterKey)));
    } catch (error) {
      notifyError(error, 'File not downloaded');
    } finally {
      setExporting(false);
    }
  };

  const upload = () =>
    NiceModal.show(LeaveUploadModal, { kind: 'balances' }).then(() => {
      toast.success('Balances changed');
      reload();
    });

  const current = thisYear();
  // the API leaves the figure out for anyone who may not see pay
  const showsValue =
    summary?.unusedValueKobo !== undefined ||
    people.some((person) => person.unusedValueKobo !== undefined);
  const columns = 5 + (showsValue ? 1 : 0);

  return (
    <DashboardLayout pageTitle="Leave balances">
      <Head>
        <title>Leave balances</title>
      </Head>
      {!enabled || view === 'off' ? (
        <FeatureOff />
      ) : (
        <LeaveFrame
          tab="balances"
          action={
            <div className="leave-actions">
              <Button
                label="Download"
                disabled={exporting || !people.length}
                showSpinner={exporting}
                onClick={download}
              />
              {canWrite && (
                <Button label="Upload balances" primary onClick={upload} />
              )}
            </div>
          }
        >
          {summary && (
            <dl className="leave-stats" aria-label="Balances at a glance">
              <div>
                <dt>Annual leave not used</dt>
                <dd>{countDays(summary.annualUnused)}</dd>
              </div>
              {summary.unusedValueKobo !== undefined && (
                <div>
                  <dt>Value of unused annual leave</dt>
                  <dd>{nairaWhole(summary.unusedValueKobo)}</dd>
                </div>
              )}
              <div>
                <dt>{`People with ${summary.manyDaysLeft} days or more left`}</dt>
                <dd>{summary.peopleWithManyLeft}</dd>
              </div>
            </dl>
          )}
          <div className="leave-tools">
            <label className="leave-tools__search">
              <span className="sr-only">Find an employee</span>
              <input
                type="search"
                placeholder="Find an employee"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="leave-tools__select">
              <span className="sr-only">Department</span>
              <select
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setPage({ page: 1 });
                }}
              >
                <option value="">All departments</option>
                {departments.map((one) => (
                  <option key={one} value={one}>
                    {one}
                  </option>
                ))}
              </select>
            </label>
            <label className="leave-tools__select">
              <span className="sr-only">Year</span>
              <select
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  setPage({ page: 1 });
                }}
              >
                {[current - 1, current, current + 1].map((one) => (
                  <option key={one} value={one}>
                    {one}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <TableLayout>
            <TableV2 loading={view === 'loading'}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Annual left</th>
                  <th className="hr-table__wide">Sick left</th>
                  <th className="hr-table__wide">Booked</th>
                  {showsValue && (
                    <th className="hr-table__wide">Value of unused leave</th>
                  )}
                  <th className="onboarding-table__action">Details</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => {
                  const { employee, balances } = person;
                  const isOpen = openRow === employee.id;
                  const booked =
                    person.booked ??
                    balances.reduce(
                      (sum, one) => sum + one.approved + one.pending,
                      0,
                    );

                  return (
                    <Fragment key={employee.id}>
                      <tr>
                        <td>
                          <div className="leave-person">
                            <LeaveAvatar person={employee} />
                            <div>
                              <span>{personName(employee)}</span>
                              <span className="onboarding-table__note">
                                {employee.department || ''}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>{leftOf(balances, 'annual')}</td>
                        <td className="hr-table__wide">
                          {leftOf(balances, 'sick')}
                        </td>
                        <td className="hr-table__wide">{booked}</td>
                        {showsValue && (
                          <td className="hr-table__wide">
                            {person.unusedValueKobo === undefined
                              ? '-'
                              : nairaWhole(person.unusedValueKobo)}
                          </td>
                        )}
                        <td className="onboarding-table__action">
                          <button
                            type="button"
                            className="onboarding-link"
                            aria-expanded={isOpen}
                            aria-label={`${isOpen ? 'Hide' : 'Show'} ${personName(
                              employee,
                            )}`}
                            onClick={() =>
                              setOpenRow(isOpen ? null : employee.id)
                            }
                          >
                            {isOpen ? 'Hide' : 'Show'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="leave-balances__open">
                          <td colSpan={columns}>
                            <div className="leave-balances__panel">
                              <div className="leave-balances__cards">
                                {balances.map((balance) => (
                                  <BalanceCard
                                    key={balance.policyId}
                                    balance={balance}
                                  />
                                ))}
                                {balances.length === 0 && (
                                  <p className="leave__hint">
                                    No leave policy covers this person.
                                  </p>
                                )}
                              </div>
                              <div className="leave-balances__side">
                                {person.carryText && (
                                  <p className="leave__hint">
                                    {person.carryText}
                                  </p>
                                )}
                                {canWrite && balances.length > 0 && (
                                  <button
                                    type="button"
                                    className="onboarding-link"
                                    onClick={() =>
                                      NiceModal.show(AdjustAnyBalanceModal, {
                                        employeeId: employee.id,
                                        balances,
                                      }).then(() => {
                                        toast.success('Balance changed');
                                        reload();
                                      })
                                    }
                                  >
                                    Adjust a balance
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="onboarding-link"
                                  onClick={() =>
                                    NiceModal.show(BalanceHistoryModal, {
                                      employeeId: employee.id,
                                      name: personName(employee),
                                      year,
                                    })
                                  }
                                >
                                  See every change
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </TableV2>
          </TableLayout>
          {view === 'failed' && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the balances." />
              <Button label="Try again" onClick={reload} />
            </div>
          )}
          {view === 'ready' && people.length === 0 && (
            <TableEmptyState
              text={
                search || department
                  ? 'Nobody with leave matches these filters'
                  : 'Nobody has leave yet. Add a leave policy first.'
              }
            />
          )}
          <Pagination meta={meta} refresh={(next) => setPage(next)} />
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveBalancesPage, ['Employee', 'read']);
