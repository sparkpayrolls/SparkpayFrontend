import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { EmployeeLeaveBalances, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrFilter, LeaveFrame } from '@/components/HrPage/hr-page.component';
import { InputV2 } from '@/components/Input/Input.component';
import { AdjustBalanceModal } from '@/components/Leave/adjust-balance-form.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { dayOf } from '@/components/TimeTracking/timesheet.helpers';

const thisYear = () => Number(dayOf(new Date()).slice(0, 4));

/** How much leave everybody has left (M04-02). */
const LeaveBalancesPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [year, setYear] = useState(thisYear);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState<Record<string, unknown>>({});
  const [people, setPeople] = useState<EmployeeLeaveBalances[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [view, setView] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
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

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let isCurrent = true;
    setView('loading');
    $api.leave
      .getBalances({ ...page, year, ...(search ? { search } : {}) })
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
  }, [enabled, year, search, page, version]);

  const download = async () => {
    setExporting(true);
    try {
      saveCsv(
        await $api.leave.exportBalances({
          year,
          ...(search ? { search } : {}),
        }),
      );
    } catch (error) {
      notifyError(error, 'File not downloaded');
    } finally {
      setExporting(false);
    }
  };

  const rows = people.flatMap(({ employee, balances }) =>
    balances.map((balance) => ({ employee, balance })),
  );
  const current = thisYear();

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
            <button
              type="button"
              className="onboarding-link"
              disabled={exporting || !rows.length}
              onClick={download}
            >
              Download CSV
            </button>
          }
        >
          <div className="hr-filters">
            <InputV2
              label="Find an employee"
              id="leave_search"
              labelFor="leave_search"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <HrFilter
              label="Year"
              all={`${current}`}
              value={year === current ? '' : `${year}`}
              options={[current - 1, current + 1].map((one) => ({
                value: `${one}`,
                label: `${one}`,
              }))}
              onChange={(value) => {
                setYear(value ? Number(value) : current);
                setPage({ page: 1 });
              }}
            />
          </div>
          <TableLayout>
            <TableV2 loading={view === 'loading'}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="hr-table__wide">Earned</th>
                  <th className="hr-table__wide">Carried over</th>
                  <th className="hr-table__wide">Booked</th>
                  <th>Available</th>
                  {canWrite && (
                    <th className="onboarding-table__action">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ employee, balance }) => (
                  <tr key={`${employee.id} ${balance.policyId}`}>
                    <td>
                      {personName(employee)}
                      <span className="onboarding-table__note">
                        {balance.name}
                      </span>
                    </td>
                    <td className="hr-table__wide">
                      {`${balance.earned} of ${balance.yearly}`}
                    </td>
                    <td className="hr-table__wide">{balance.carriedOver}</td>
                    <td className="hr-table__wide">
                      {balance.approved + balance.pending}
                    </td>
                    <td>{balance.available}</td>
                    {canWrite && (
                      <td className="onboarding-table__action">
                        <button
                          type="button"
                          className="onboarding-link"
                          aria-label={`Adjust ${balance.name} for ${personName(
                            employee,
                          )}`}
                          onClick={() =>
                            NiceModal.show(AdjustBalanceModal, {
                              employeeId: employee.id,
                              balance,
                            }).then(() => {
                              toast.success('Balance changed');
                              reload();
                            })
                          }
                        >
                          Adjust
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {view === 'failed' && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the balances." />
              <Button label="Try again" onClick={reload} />
            </div>
          )}
          {view === 'ready' && rows.length === 0 && (
            <TableEmptyState
              text={
                search
                  ? 'Nobody with leave has this name'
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
