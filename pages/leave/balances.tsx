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
  LeaveBalanceRow,
  LeaveBalanceSummary,
  LeavePolicy,
  LeaveTypeBalance,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import {
  Dropdown,
  IconButton,
  Pages,
  SearchBox,
  SkeletonRows,
  TableMessage,
} from '@/components/Controls';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import { AdjustBalanceModal } from '@/components/Leave/adjust-balance-form.component';
import { BalanceHistoryModal } from '@/components/Leave/balance-history.component';
import {
  countDays,
  nairaWhole,
} from '@/components/Leave/leave-request.helpers';
import { LeaveAvatar } from '@/components/Leave/leave-review.component';
import { LeaveUploadModal } from '@/components/Leave/leave-upload-modal.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { dayOf } from '@/components/TimeTracking/timesheet.helpers';

const thisYear = () => Number(dayOf(new Date()).slice(0, 4));

type View = 'loading' | 'ready' | 'failed' | 'off';

/**
 * The server's `used` also counts leave that is booked and not yet taken,
 * and Booked has its own column, so those days are taken off here. Without
 * this the same days show twice.
 */
const takenDays = ({ used, booked }: { used: number; booked: number }) =>
  Math.max(0, used - booked);

/** "3 of 20", with the days left in bold. */
const LeftOf = ({ left, total }: { left: number; total: number }) => (
  <span className="leave-balances__left">
    <b>{left}</b> of {total}
  </span>
);

/**
 * Every leave type for one person, under their row (04-balances): left, used
 * with a bar, booked and carried over, with a pencil to adjust each one and a
 * clock for every change. The list scrolls inside when it is long.
 */
const AllLeaveTypes = ({
  row,
  year,
  canWrite,
  onChanged,
}: {
  row: LeaveBalanceRow;
  year: number;
  canWrite: boolean;
  onChanged(): void;
}) => {
  const { employee } = row;
  const name = personName(employee);
  const [items, setItems] = useState<LeaveTypeBalance[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setFailed(false);
    setItems(null);
    $api.leave
      .getEmployeeBalanceRows(employee.id, year)
      .then((loaded) => isCurrent && setItems(loaded))
      .catch(() => isCurrent && setFailed(true));

    return () => {
      isCurrent = false;
    };
  }, [employee.id, year, version]);

  const adjust = (item: LeaveTypeBalance) =>
    NiceModal.show(AdjustBalanceModal, {
      employeeId: employee.id,
      balance: {
        policyId: item.policy.id,
        name: item.policy.name,
        year,
        available: item.left,
      },
    }).then(() => {
      toast.success('Balance changed');
      setVersion((count) => count + 1);
      onChanged();
    });

  return (
    <section
      className="leave-balances__panel"
      aria-label={`All leave types for ${name}`}
    >
      <div className="leave-balances__panel-head">
        <h3>{`All leave types for ${name}`}</h3>
        <IconButton
          icon="clock"
          bare
          label="See every change"
          onClick={() =>
            NiceModal.show(BalanceHistoryModal, {
              employeeId: employee.id,
              name,
              year,
            })
          }
        />
      </div>
      {failed && (
        <TableMessage
          alert
          title="We could not load these balances"
          text="Check your internet and try again."
          action={
            <Button
              label="Try again"
              onClick={() => setVersion((count) => count + 1)}
            />
          }
        />
      )}
      {!failed && !items && (
        <p className="leave__hint" role="status">
          Loading
        </p>
      )}
      {items?.length === 0 && (
        <p className="leave__hint">No leave policy covers this person.</p>
      )}
      {!!items?.length && (
        <div className="leave-balances__inner" tabIndex={0} role="region" aria-label={`Leave types for ${name}`}>
          <table>
            <thead>
              <tr>
                <th scope="col">Leave type</th>
                <th scope="col">Left</th>
                <th scope="col">Used</th>
                <th scope="col">Booked</th>
                <th scope="col">Carried over</th>
                {canWrite && (
                  <th scope="col">
                    <span className="sr-only">Adjust</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const taken = takenDays(item);
                const share =
                  item.total > 0
                    ? Math.min(100, Math.max(0, (taken / item.total) * 100))
                    : 0;

                return (
                  <tr key={item.policy.id}>
                    <th scope="row">{item.policy.name}</th>
                    <td>
                      <LeftOf left={item.left} total={item.total} />
                    </td>
                    <td>
                      <span className="leave-balances__used">
                        <span>{taken}</span>
                        <span
                          className="leave-balance__bar"
                          role="img"
                          aria-label={`${taken} used of ${item.total}`}
                        >
                          <span style={{ width: `${share}%` }} />
                        </span>
                      </span>
                    </td>
                    <td>{item.booked}</td>
                    <td>{item.carriedOver}</td>
                    {canWrite && (
                      <td className="leave-balances__adjust">
                        <IconButton
                          icon="pencil"
                          bare
                          label={`Adjust ${item.policy.name.toLowerCase()}`}
                          onClick={() => adjust(item)}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);
  // left empty, the server shows annual leave
  const [policyId, setPolicyId] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [rows, setRows] = useState<LeaveBalanceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<LeaveBalanceSummary | null>(null);
  const [view, setView] = useState<View>('loading');
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    // wait until they stop typing
    const timer = setTimeout(() => {
      if (name.trim() === search) return;
      setSearch(name.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [name, search]);

  const filters = {
    year,
    ...(policyId ? { policyId } : {}),
    ...(search ? { search } : {}),
    ...(department ? { department } : {}),
  };
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let isCurrent = true;
    setView('loading');
    setOpenRow(null);
    $api.leave
      .getBalanceRows({ ...JSON.parse(filterKey), page, perPage })
      .then((loaded) => {
        if (!isCurrent) return;
        setRows(loaded.rows);
        setTotal(loaded.total || loaded.rows.length);
        setView('ready');
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          setView('off');
          return;
        }
        setRows([]);
        setView('failed');
        notifyError(error, 'Balances not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, filterKey, page, perPage, version]);

  // the cards, the leave types and the departments help; they fail quietly
  useEffect(() => {
    if (!enabled) return undefined;
    let isCurrent = true;
    const { year: chosenYear, search: words, department: team } =
      JSON.parse(filterKey);
    Promise.resolve()
      .then(() =>
        $api.leave.getBalanceSummary({
          year: chosenYear,
          ...(words ? { search: words } : {}),
          ...(team ? { department: team } : {}),
        }),
      )
      .then((loaded) => isCurrent && setSummary(loaded))
      .catch(() => isCurrent && setSummary(null));

    return () => {
      isCurrent = false;
    };
  }, [enabled, filterKey, version]);

  useEffect(() => {
    if (!enabled) return undefined;
    // nothing is set once the page has closed
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getDepartments())
      .then((loaded) => isCurrent && setDepartments(loaded))
      .catch(() => {});
    Promise.resolve()
      .then(() => $api.leave.getPolicies('active'))
      .then((loaded) => isCurrent && setPolicies(loaded || []))
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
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

  const filterBy =
    <T,>(set: (_value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  const clearFilters = () => {
    setName('');
    setSearch('');
    setDepartment('');
    setPage(1);
  };

  const current = thisYear();
  const annual = policies.find((one) => one.type === 'annual');
  const chosen = policies.find((one) => one.id === policyId);
  const isAnnual = chosen ? chosen.type === 'annual' : true;
  const policyOptions = policies.length
    ? policies.map((one) => ({ value: one.id, label: one.name }))
    : [{ value: '', label: 'Annual leave' }];
  // the value of days left is for annual leave, and only when the API sends it
  const showsValue = isAnnual && rows.some((row) => row.value !== undefined);
  const columns = 6 + (showsValue ? 1 : 0);
  const filtered = !!(search || department);
  const ready = view === 'ready';

  return (
    <DashboardLayout pageTitle="Leave balances">
      <Head>
        <title>Leave balances</title>
      </Head>
      {!enabled || view === 'off' ? (
        <FeatureOff />
      ) : (
        <LeaveFrame tab="balances">
          {ready && rows.length > 0 && summary && (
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
            <h2 className="leave-tools__count" aria-live="polite">
              {view === 'loading' && 'Loading'}
              {view === 'failed' && 'Balances'}
              {ready && `${total} ${total === 1 ? 'employee' : 'employees'}`}
            </h2>
            <SearchBox
              placeholder="Find an employee"
              value={name}
              onChange={setName}
            />
            <Dropdown
              label="Leave type"
              hideLabel
              value={policyId || annual?.id || ''}
              options={policyOptions}
              onChange={filterBy(setPolicyId)}
            />
            <Dropdown
              label="Department"
              hideLabel
              value={department}
              options={[
                { value: '', label: 'All departments' },
                ...departments.map((one) => ({ value: one, label: one })),
              ]}
              onChange={filterBy(setDepartment)}
            />
            <Dropdown
              label="Year"
              hideLabel
              value={String(year)}
              options={[current - 1, current, current + 1].map((one) => ({
                value: String(one),
                label: String(one),
              }))}
              onChange={(value) => {
                setYear(Number(value));
                setPage(1);
              }}
              alignRight
            />
            {canWrite && (
              <IconButton
                icon="upload"
                label="Upload balances"
                onClick={upload}
              />
            )}
            <IconButton
              icon="download"
              label="Download this list"
              disabled={exporting || !ready || !rows.length}
              onClick={download}
            />
          </div>
          {view === 'failed' && (
            <TableMessage
              alert
              title="We could not load the balances"
              text="Check your internet and try again."
              action={<Button label="Try again" onClick={reload} />}
            />
          )}
          {ready && rows.length === 0 && filtered && (
            <TableMessage
              title="Nobody matches"
              text={
                search
                  ? `No employee is called "${search}"${
                      department ? ` in ${department}` : ''
                    }.`
                  : `Nobody in ${department} has this leave.`
              }
              action={
                <Button label="Clear the filters" onClick={clearFilters} />
              }
            />
          )}
          {ready && rows.length === 0 && !filtered && (
            <TableMessage
              title="No balances yet"
              text="Balances show here when a leave policy covers your employees."
              action={
                canWrite && (
                  <Button
                    label="Set up a policy"
                    element="a"
                    href="/leave/policies"
                  />
                )
              }
            />
          )}
          {(view === 'loading' || (ready && rows.length > 0)) && (
            <TableLayout>
              <TableV2
                className="leave-balances"
                aria-busy={view === 'loading'}
              >
                <thead>
                  {view === 'loading' ? (
                    <tr className="leave-balances__head-loading">
                      <th colSpan={6} aria-label="Loading" />
                    </tr>
                  ) : (
                    <tr>
                      <th>Employee</th>
                      <th>Left</th>
                      <th>Used</th>
                      <th>Booked</th>
                      <th>Carried over</th>
                      {showsValue && <th>Value of days left</th>}
                      <th className="onboarding-table__action">
                        <span className="sr-only">Open</span>
                      </th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {view === 'loading' && (
                    <SkeletonRows rows={6} columns={6} avatar />
                  )}
                  {ready &&
                    rows.map((row) => {
                      const { employee } = row;
                      const isOpen = openRow === employee.id;

                      return (
                        <Fragment key={employee.id}>
                          <tr className={isOpen ? 'is-open' : undefined}>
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
                            <td>
                              <LeftOf left={row.left} total={row.total} />
                            </td>
                            <td>{takenDays(row)}</td>
                            <td>{row.booked}</td>
                            <td>{row.carriedOver}</td>
                            {showsValue && (
                              <td>
                                {row.value === undefined
                                  ? '-'
                                  : nairaWhole(row.value)}
                              </td>
                            )}
                            <td className="onboarding-table__action">
                              <IconButton
                                icon={isOpen ? 'chevron-up' : 'chevron-down'}
                                bare
                                aria-expanded={isOpen}
                                label={`${
                                  isOpen ? 'Close' : 'Open'
                                } all leave types for ${personName(employee)}`}
                                onClick={() =>
                                  setOpenRow(isOpen ? null : employee.id)
                                }
                              />
                            </td>
                          </tr>
                          {isOpen && (
                            <tr className="leave-balances__open">
                              <td colSpan={columns}>
                                <AllLeaveTypes
                                  row={row}
                                  year={year}
                                  canWrite={canWrite}
                                  onChanged={reload}
                                />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                </tbody>
              </TableV2>
            </TableLayout>
          )}
          {ready && (
            <Pages
              page={page}
              perPage={perPage}
              total={total}
              noun="employees"
              nounOne="employee"
              onPage={setPage}
              onPerPage={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          )}
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeaveBalancesPage, ['Employee', 'read']);
