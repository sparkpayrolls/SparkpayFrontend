import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  LoanPeriod,
  StaffLoanDetails,
  StaffLoanEntry,
  StaffLoanMonth,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import {
  HrFacts,
  HrNotice,
  HrSection,
} from '@/components/HrPage/hr-page.component';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { LoanNextStep } from '@/components/StaffLoans/loan-next-step.component';
import {
  LoanAction,
  LoanActionModal,
} from '@/components/StaffLoans/loan-action-modals.component';
import {
  entryLabel,
  isRunning,
  loanMoney,
  loanSize,
  monthLabel,
  periodLabel,
  samePeriod,
  statusLabel,
} from '@/components/StaffLoans/staff-loan.helpers';
import { TableV2 } from '@/components/Table/Table.component';

type Loaded = {
  loan: StaffLoanDetails;
  entries: StaffLoanEntry[];
  months: StaffLoanMonth[];
};

/** One loan: what is left, what happens next, and everything so far. */
const StaffLoanPage: NextPage = () => {
  const enabled = isFeatureOn('staffLoans');
  const id = useRouter().query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Payroll', 'write']], administrator);
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      const [loan, entries, months] = await Promise.all([
        $api.staffLoan.getLoan(id),
        $api.staffLoan.getEntries(id),
        $api.staffLoan.getMonths(id),
      ]);
      setData({ loan, entries, months });
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Loan not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const run = async (
    work: () => Promise<unknown>,
    saved: string,
    failure: string,
  ) => {
    setBusy(true);
    try {
      await work();
      toast.success(saved);
      await load();
    } catch (error) {
      notifyError(error, failure);
    } finally {
      setBusy(false);
    }
  };

  const loan = data?.loan;
  const months = (data?.months ?? []).filter((month) => monthLabel(month));
  const skipped = (period: LoanPeriod) =>
    months.some(
      (month) => month.state === 'skipped' && samePeriod(month.period, period),
    );
  const openAction = (action: LoanAction) =>
    NiceModal.show(LoanActionModal, {
      action,
      loan: loan as StaffLoanDetails,
      months: (loan as StaffLoanDetails).schedule.remaining
        .map(({ period }) => period)
        .filter((period) => !skipped(period))
        .slice(0, 12),
    }).then(() => {
      toast.success('Loan updated');
      return load();
    });

  const running = !!loan && isRunning(loan.status);

  return (
    <DashboardLayout pageTitle="Staff loan">
      <Head>
        <title>Staff loan</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && !data && (
        <>
          <TableEmptyState text="We could not show this loan." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && loan && (
        <PageFrame
          back={{ href: '/staff-loans', label: 'Staff Loans' }}
          title={personName(loan.employee)}
          note={`${statusLabel(loan.status)} · ${loanSize(loan)}`}
        >
          {loan.proposedTerms && (
            <HrNotice
              action={
                canWrite && (
                  <button
                    type="button"
                    className="onboarding-link"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => $api.staffLoan.cancelTerms(loan.id),
                        'New terms withdrawn',
                        'New terms not withdrawn',
                      )
                    }
                  >
                    Withdraw
                  </button>
                )
              }
            >
              New terms are waiting for the employee to sign:{' '}
              {loanMoney(loan.proposedTerms.instalmentKobo)} a month. Until then
              they repay {loanMoney(loan.instalmentKobo)}.
            </HrNotice>
          )}
          <div className="onboarding__columns">
            <div className="onboarding__stack">
              {running && loan.status === 'active' && (
                <HrSection title="Still to come">
                  <TableV2>
                    <thead>
                      <tr>
                        <th>Payroll</th>
                        <th>Repayment</th>
                        <th>Left after it</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loan.schedule.remaining.map((line) => (
                        <tr key={periodLabel(line.period)}>
                          <td>{periodLabel(line.period)}</td>
                          <td>{loanMoney(line.amountKobo)}</td>
                          <td>{loanMoney(line.balanceAfterKobo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </TableV2>
                </HrSection>
              )}
              {months.length > 0 && (
                <HrSection title="Payroll months">
                  <TableV2>
                    <thead>
                      <tr>
                        <th>Payroll</th>
                        <th>What happened</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {months.map((month) => (
                        <tr key={periodLabel(month.period)}>
                          <td>{periodLabel(month.period)}</td>
                          <td>
                            <span
                              className={
                                month.state === 'missed' ||
                                month.overtakenKobo > 0
                                  ? 'hr-table__problem'
                                  : undefined
                              }
                            >
                              {monthLabel(month)}
                            </span>{' '}
                            {canWrite &&
                              running &&
                              month.state === 'skipped' && (
                                <button
                                  type="button"
                                  className="onboarding-link"
                                  disabled={busy}
                                  aria-label={`Undo skip: ${periodLabel(
                                    month.period,
                                  )}`}
                                  onClick={() =>
                                    run(
                                      () =>
                                        $api.staffLoan.undoSkip(
                                          loan.id,
                                          month.period,
                                        ),
                                      'Month is back in the plan',
                                      'Skip not undone',
                                    )
                                  }
                                >
                                  Undo
                                </button>
                              )}
                          </td>
                          <td>
                            {['taken', 'posted', 'posting'].includes(
                              month.state,
                            )
                              ? loanMoney(month.takenKobo ?? month.amountKobo)
                              : 'None'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableV2>
                </HrSection>
              )}
              <HrSection title="History">
                {data.entries.length ? (
                  <TableV2>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>What</th>
                        <th>Amount</th>
                        <th>Left</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.entries.map((entry) => (
                        <tr key={entry.id}>
                          <td>{formatDay(entry.occurredAt)}</td>
                          <td>
                            {entryLabel(entry)}
                            {entry.note && (
                              <span className="onboarding-table__note">
                                {entry.note}
                              </span>
                            )}
                          </td>
                          <td>{loanMoney(entry.deltaKobo)}</td>
                          <td>{loanMoney(entry.balanceAfterKobo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </TableV2>
                ) : (
                  <TableEmptyState text="This starts once the employee has been paid" />
                )}
              </HrSection>
            </div>
            <div className="onboarding__stack is-side">
              <LoanNextStep loan={loan} canWrite={canWrite} onChange={load} />
              <OnboardingCard title="Loan">
                <HrFacts
                  items={[
                    {
                      label: 'Left to repay',
                      value:
                        loan.paidOutKobo > 0 && loanMoney(loan.balanceKobo),
                    },
                    {
                      label: 'Monthly repayment',
                      value: loanMoney(loan.instalmentKobo),
                    },
                    {
                      label: 'First repayment',
                      value:
                        ['requested', 'approved', 'signed'].includes(
                          loan.status,
                        ) && periodLabel(loan.startPeriod),
                    },
                    {
                      label: 'Last repayment',
                      value:
                        loan.status === 'active' &&
                        loan.expectedEndPeriod &&
                        periodLabel(loan.expectedEndPeriod),
                    },
                    {
                      label: 'Started before SparkPay',
                      value:
                        loan.imported && formatDay(loan.imported.startedOn),
                    },
                    { label: 'Reason', value: loan.reason },
                  ]}
                />
              </OnboardingCard>
              {canWrite && running && (
                <OnboardingCard title="Change this loan">
                  <div className="onboarding__stack">
                    {loan.status === 'paused' ? (
                      <Button
                        label="Start repayments again"
                        primary
                        disabled={busy}
                        onClick={() =>
                          run(
                            () => $api.staffLoan.resume(loan.id),
                            'Repayments start again with the next payroll',
                            'Repayments not started',
                          )
                        }
                      />
                    ) : (
                      <>
                        <Button
                          label="Skip a month"
                          onClick={() => openAction('skip')}
                        />
                        <Button
                          label="Pause repayments"
                          onClick={() => openAction('pause')}
                        />
                      </>
                    )}
                    <Button
                      label="Record an early repayment"
                      onClick={() => openAction('early')}
                    />
                    <Button
                      label="Change the monthly repayment"
                      onClick={() => openAction('terms')}
                    />
                    <Button
                      label="Write off"
                      danger
                      onClick={() => openAction('writeOff')}
                    />
                  </div>
                </OnboardingCard>
              )}
            </div>
          </div>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(StaffLoanPage, ['Payroll', 'read']);
