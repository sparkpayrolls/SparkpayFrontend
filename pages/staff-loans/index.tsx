import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { PaginationMeta, StaffLoan } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrFilter } from '@/components/HrPage/hr-page.component';
import { PageFrame } from '@/components/Onboarding/onboarding-frame.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import {
  LOAN_CHIPS,
  loanMoney,
  periodLabel,
  STATUS_OPTIONS,
  statusLabel,
} from '@/components/StaffLoans/staff-loan.helpers';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

type Params = { page: number; limit: number; status?: string };

const StaffLoansPage: NextPage = () => {
  const enabled = isFeatureOn('staffLoans');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Payroll', 'write']], administrator);
  const [loans, setLoans] = useState<StaffLoan[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState<Params>({ page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a filter that has since changed is dropped
    let current = true;
    setLoading(true);
    setFailed(false);
    $api.staffLoan
      .getLoans(params)
      .then((res) => {
        if (!current) return;
        setLoans(res.data);
        setMeta(res.meta);
      })
      .catch((error) => {
        if (!current) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setSwitchedOff(true);
          return;
        }
        setLoans([]);
        setMeta(undefined);
        setFailed(true);
        notifyError(error, 'Loans not loaded');
      })
      .finally(() => current && setLoading(false));

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  return (
    <DashboardLayout pageTitle="Staff Loans">
      <Head>
        <title>Staff Loans</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <PageFrame
          title="Staff Loans"
          note="Repayments are taken from salary in each payroll."
          action={
            canWrite && (
              <Link href="/staff-loans/import">
                <a className="onboarding-link">Bring in existing loans</a>
              </Link>
            )
          }
        >
          <div className="hr-filters">
            <HrFilter
              label="Status"
              all="All statuses"
              value={params.status}
              options={STATUS_OPTIONS}
              onChange={(status) =>
                setParams((now) => ({ ...now, page: 1, status }))
              }
            />
          </div>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Left to repay</th>
                  <th className="hr-table__wide">Next repayment</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => (
                  <tr key={loan.id}>
                    <td>
                      <Link href={`/staff-loans/${loan.id}`}>
                        <a>{personName(loan.employee)}</a>
                      </Link>
                      <span className="onboarding-table__note">
                        Borrowed{' '}
                        {loanMoney(
                          loan.imported?.originalKobo ?? loan.principalKobo,
                        )}
                      </span>
                    </td>
                    <td>
                      <StatusChip
                        status={LOAN_CHIPS[loan.status]}
                        label={statusLabel(loan.status)}
                      />
                    </td>
                    <td>{loanMoney(loan.balanceKobo)}</td>
                    <td className="hr-table__wide">
                      {loan.status === 'active' && loan.nextRepayment
                        ? `${loanMoney(
                            loan.nextRepayment.amountKobo,
                          )} in ${periodLabel(loan.nextRepayment.period)}`
                        : 'None'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the loans." />
              <Button
                label="Try again"
                onClick={() => setAttempt((count) => count + 1)}
              />
            </div>
          )}
          {!loading && !failed && loans.length === 0 && (
            <TableEmptyState
              text={
                params.status ? 'No loans match this filter' : 'No loans yet'
              }
            />
          )}
          <Pagination
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams((now) => ({
                ...now,
                page: Number(page) || 1,
                limit: Number(perPage) || now.limit,
              }))
            }
          />
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(StaffLoansPage, ['Payroll', 'read']);
