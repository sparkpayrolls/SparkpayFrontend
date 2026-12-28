import type { NextPage } from 'next';
import { TableLayout } from '@/components/Table/table-layout.component';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayoutV2 from 'src/layouts/dashboard-layout-v2/DashboardLayoutV2';
import { WalletBalanceChip } from '@/components/WalletBalanceChip/wallet-balance-chip.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { DateTimeChip } from '@/components/DateTimeChip/date-time-chip';
import { MissingBankDetails } from '@/components/Payroll/missing-bank-details.component';
import { SinglePayrollDetail } from '@/components/Payroll/single-payroll-detail.component';
import { $api } from 'src/api';
import { TotalPayrollChip } from '@/components/Payroll/total-payroll-chip.component';
import { useRouter } from 'next/router';
import withAuth from 'src/helpers/HOC/withAuth';
import { NotFound } from '@/components/Misc/not-found.component';
import {
  Employee,
  Payroll,
  PayrollApprovalAction,
  PayrollEmployee,
  PayrollStatus,
  PayrollStatusEnum,
  Response,
} from 'src/api/types';
import { HttpError } from 'src/api/repo/http.error';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { useSocket } from 'src/helpers/hooks/use-socket.hook';
import { useWalletBalance } from 'src/helpers/hooks/use-wallet-balance.hook';
import { SearchForm } from '@/components/Form/search.form';
import { KebabMenu } from '@/components/KebabMenu/KebabMenu.component';
import { toast } from 'react-toastify';
import { notifyError, notifyLoadError } from 'src/helpers/errors/notify-error';
import { Identity } from '@/components/Identity/identity.component';
import { Button } from '@/components/Button/Button.component';
import type { PayrollAgGridRow } from '@/components/Payroll/payroll-employees-ag-grid.types';
import dynamic from 'next/dynamic';

const PayrollEmployeesAgGrid = dynamic(
  () =>
    import('@/components/Payroll/payroll-employees-ag-grid').then(
      (mod) => mod.PayrollEmployeesAgGrid,
    ),
  { ssr: false },
) as typeof import('@/components/Payroll/payroll-employees-ag-grid').PayrollEmployeesAgGrid;

const PayDetails: NextPage = () => {
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  const socket = useSocket();
  const { walletBalance, loading: loadingWalletBalance } = useWalletBalance();
  const [apiCalls, setApiCalls] = useState(0);
  const [payrollNotFound, setPayrollNotFound] = useState(false);
  const [payroll, setPayroll] = useState<Payroll | null>(null);
  const [employees, setEmployees] = useState<Response<PayrollEmployee[]>>();
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  const currency = Util.getCurrencySymbolFromAdministrator(administrator);
  const totals: Record<string, number> = {
    'Total Salary Amount': 0,
    'Total Net Salary': 0,
  };
  const headerRow: Set<string> = new Set();
  const remittanceRows: string[] = [];
  const loading = apiCalls > 0;
  const hasEmployees = !!employees?.data?.length;
  const payrollId = router.query.id as string;

  const getPayroll = useCallback(async () => {
    try {
      setApiCalls((c) => c + 1);
      if (payrollId) {
        const payroll = await $api.payroll.getById(payrollId);
        setPayroll(payroll);
      }
    } catch (error) {
      const err = error as HttpError;
      if (err.status === 404) {
        setPayrollNotFound(true);
        return;
      }
      notifyLoadError(error, 'Payroll not loaded');
    } finally {
      setApiCalls((c) => c - 1);
    }
  }, [setPayroll, payrollId]);

  const getPayrollEmployees = useCallback(async () => {
    try {
      setApiCalls((c) => c + 1);
      if (payrollId) {
        const employees = await $api.payroll.getPayrollEmployees(payrollId, {
          all: true,
        });
        setEmployees(employees);
      }
    } catch (error) {
      notifyLoadError(error, 'Payroll employees not loaded');
    } finally {
      setApiCalls((c) => c - 1);
    }
  }, [payrollId, setEmployees]);

  const viewRows = useMemo<PayrollAgGridRow[]>(() => {
    return (employees?.data || []).map((e) => {
      const employee = e.employee as Employee;
      return {
        id: e.id,
        name: `${employee.firstname} ${employee.lastname}`,
        salary: e.salary,
        netSalary: e.netSalary,
        bonus: Util.sum(e.bonuses?.map((d) => d.amount) || []),
        deduction: Util.sum(e.deductions?.map((d) => d.amount) || []),
        tax: e.tax?.amount || 0,
        pension:
          ((e.pension?.employeeContribution as number) || 0) +
          ((e.pension?.voluntaryContribution as number) || 0),
        nhf: e.nhf?.amount || 0,
        nsitf: e.nsitf?.amount || 0,
        nhis: e.nhis?.amount || 0,
        payoutStatus: e.payoutStatus,
      };
    });
  }, [employees?.data]);

  // people this payroll has not paid yet
  const waiting = (employees?.data || [])
    .filter(({ payoutStatus }) => payoutStatus === 'pending')
    .map(({ employee }) => (employee as Employee).id);

  const downloadPayslips = async (params: {
    shouldDownloadOnly: boolean;
    payrollEmployeeIds: string[];
  }) => {
    try {
      if (loading) {
        return;
      }
      setApiCalls(Math.max(apiCalls + 1, 1));
      const payslips = await $api.payroll.downloadPayslips(payrollId, params);
      if (params.shouldDownloadOnly) {
        payslips.forEach((payslip) => {
          Util.downloadFile({
            file: `data:application/pdf;base64,${payslip}`,
            name: 'payslip.pdf',
          });
        });
      }
      toast.success('payslip fetched successfully');
    } catch (error) {
      notifyError(
        error,
        params.shouldDownloadOnly
          ? 'Payslips not downloaded'
          : 'Payslips not sent',
      );
    } finally {
      setApiCalls(Math.max(apiCalls - 1, 0));
    }
  };
  const downloadReport = async () => {
    try {
      setApiCalls(Math.max(apiCalls + 1, 1));
      if (loading || !payroll) {
        return;
      }
      const report = await $api.payroll.downloadReport([payroll?.id]);

      Util.downloadFile({
        file: `data:application/vnd.ms-excel;base64,${report}`,
        name: 'payroll_report.xlsx',
      });

      toast.success('payroll report downloaded successfully');
    } catch (error) {
      notifyError(error, 'Report not downloaded');
    } finally {
      setApiCalls(Math.max(apiCalls - 1, 0));
    }
  };

  useEffect(() => {
    getPayroll();
    getPayrollEmployees();
  }, [getPayroll, getPayrollEmployees, administrator]);

  useEffect(() => {
    if (socket) {
      socket.on('Payroll', (data: Payroll) => {
        if (data.id === payroll?.id) {
          setPayroll(data);
        }
      });
      socket.on('PayrollEmployee', (payrollEmployee: PayrollEmployee) => {
        if (payrollEmployee.payroll === payroll?.id) {
          socket.emit(
            'GetPayrollEmployees',
            { all: true, payroll: payroll?.id },
            (data: Response<PayrollEmployee[]>) => {
              setEmployees(data);
            },
          );
        }
      });
    }
  }, [payroll, socket]);

  const canApprove =
    payroll?.status === PayrollStatusEnum.PendingApproval &&
    payroll?.approvers?.some(
      (app) => app.adminId === administrator?.id && !app.action,
    );

  const approveOrRejectPayroll = (action: PayrollApprovalAction) => {
    return () => {
      setApiCalls((c) => c + 1);
      $api.payroll
        .approveOrReject(payroll?.id as string, action)
        .then((res) => {
          setPayroll({ ...payroll, ...res.data });
          toast.success(`Payroll ${action} action successful.`);
        })
        .catch((error) => {
          notifyError(
            error,
            action === PayrollApprovalAction.Approve
              ? 'Payroll not approved'
              : 'Payroll not rejected',
          );
        })
        .finally(() => {
          setApiCalls((c) => c - 1);
        });
    };
  };

  employees?.data?.forEach((employee) => {
    totals['Total Salary Amount'] += employee.salary;
    totals['Total Net Salary'] += employee.netSalary;
    if (employee.deductions && employee.deductions.length) {
      totals['Total Deductions'] = totals['Total Deductions'] || 0;
      totals['Total Deductions'] += Util.sum(
        employee.deductions.map((d) => d.amount),
      );
      headerRow.add('deductions');
    }
    if (employee.bonuses && employee.bonuses.length) {
      totals['Total Bonuses'] = totals['Total Bonuses'] || 0;
      totals['Total Bonuses'] += Util.sum(
        employee.bonuses.map((d) => d.amount),
      );
      headerRow.add('bonuses');
    }
    if (employee.remittances && employee.remittances.length) {
      employee.remittances.forEach((remittance) => {
        const name = `Total ${remittance.name}`;
        totals[name] = totals[name] || 0;
        totals[name] += remittance.amount;
        if (!remittanceRows.includes(`${remittance.name} (${currency})`)) {
          remittanceRows.push(`${remittance.name} (${currency})`);
        }
      });
    }
  });

  return (
    <DashboardLayoutV2
      title="Payroll details"
      href="/payroll"
      rightTitleContent={
        canApprove && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              width: '100%',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <div
              style={{
                minWidth: '157px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
              }}
            >
              <Button
                showSpinner={loading}
                onClick={approveOrRejectPayroll(PayrollApprovalAction.Approve)}
                primary
              >
                Approve
              </Button>
            </div>

            <div
              style={{
                minWidth: '157px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
              }}
            >
              <Button
                showSpinner={loading}
                onClick={approveOrRejectPayroll(PayrollApprovalAction.Reject)}
                danger
              >
                Reject
              </Button>
            </div>
          </div>
        )
      }
    >
      {payrollNotFound && <NotFound message={`Payroll not found`} />}
      {!payrollNotFound && (
        <>
          {payroll?.status && (
            <MissingBankDetails
              status={payroll.status}
              employeeIds={waiting}
            />
          )}
          <div className=" payroll-details-section">
            <div className=" payroll-details-section__back-icon">
              <div className="payroll-details-section__payroll-details-header">
                <WalletBalanceChip
                  title="Payroll Details"
                  balance={walletBalance}
                  currency={currency}
                  loading={loadingWalletBalance}
                />

                <TotalPayrollChip
                  amount={payroll?.totalAmount || 0}
                  currency={currency}
                  loading={loading && !payroll}
                />
              </div>
              <div className="payroll-details-section__payroll-settings-details">
                <div className="employee-details__employee-settings-flex">
                  <SinglePayrollDetail
                    title="Payroll Size"
                    details={Util.formatMoneyNumber(payroll?.size || 0)}
                    loading={loading && !payroll}
                  />
                  <SinglePayrollDetail
                    title="Total Salary"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalSalary ||
                              totals['Total Salary Amount'] ||
                              0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total Net Salary"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalNetSalary ||
                              totals['Total Net Salary'] ||
                              0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total Bonus"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalBonus || totals['Total Bonuses'] || 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total Deductions"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalDeductions ||
                              totals['Total Deductions'] ||
                              0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total Tax"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalPayrollTax ?? 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total Pension"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalPayrollPension || 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total NHF"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalPayrollNHF || 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total NSITF"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalPayrollNSITF || 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Total NHIS"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(
                            payroll?.totalPayrollNHIS || 0,
                            2,
                          )}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Fee"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <>
                          {currency}{' '}
                          {Util.formatMoneyNumber(payroll?.fee || 0, 2)}
                        </>
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Date Created"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <DateTimeChip
                          textSize="text-large"
                          date={payroll.createdAt}
                        />
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Payout Date"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <DateTimeChip
                          textSize="text-large"
                          date={payroll.payDate}
                        />
                      )
                    }
                  />
                  <SinglePayrollDetail
                    title="Prorate Month"
                    loading={loading && !payroll}
                    details={payroll?.proRateMonth}
                  />
                  <SinglePayrollDetail
                    title="Status"
                    loading={loading && !payroll}
                    details={
                      payroll && (
                        <StatusChip status={payroll.status as PayrollStatus} />
                      )
                    }
                  />
                </div>
                <div
                  style={{
                    marginTop: '1.25rem',
                    display: 'flex',
                    gap: '2rem',
                    flexWrap: 'wrap',
                  }}
                >
                  {payroll?.approvers?.map((approver) => {
                    return (
                      <Identity
                        key={approver.userId}
                        image={approver.avatar}
                        name={`${approver.firstname} ${approver.lastname} ${
                          approver.adminId === administrator?.id ? '(you)' : ''
                        }`}
                        initial={approver.firstname.slice(0, 1)}
                        status={approver.action ?? 'pending'}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="payroll-details-section__employees-toolbar d-flex md-align-items-center md-justify-content-space-between gap-2 flex-direction-column md-flex-direction-row">
              <p className="payroll-details-section__payroll-breakdown-text">
                Payroll employees
              </p>

              <div className="d-flex gap-1 align-items-center">
                <SearchForm
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search employees"
                />
                <div
                  style={{
                    padding: '0.2rem',
                    border: '1px solid #d7dce0',
                    borderRadius: '4px',
                  }}
                >
                  <KebabMenu
                    items={[
                      {
                        action: downloadReport,
                        value: 'Download Report',
                      },
                      {
                        action() {
                          if (selected.length) {
                            downloadPayslips({
                              shouldDownloadOnly: false,
                              payrollEmployeeIds: selected,
                            });
                          }
                        },
                        value: 'Send payslips',
                      },
                      {
                        action() {
                          if (selected.length) {
                            downloadPayslips({
                              shouldDownloadOnly: true,
                              payrollEmployeeIds: selected,
                            });
                          }
                        },
                        value: 'Download payslips',
                      },
                    ]}
                  />
                </div>
              </div>
            </div>
            <div className="payroll-details-section__employees-grid">
              <TableLayout>
                {hasEmployees ? (
                  <PayrollEmployeesAgGrid
                    mode="view"
                    rows={viewRows}
                    currency={currency}
                    search={search}
                    loading={loading}
                    selectedIds={selected}
                    onSelectedIdsChange={setSelected}
                    onSendPayslip={(id) =>
                      downloadPayslips({
                        shouldDownloadOnly: false,
                        payrollEmployeeIds: [id],
                      })
                    }
                    onDownloadPayslip={(id) =>
                      downloadPayslips({
                        shouldDownloadOnly: true,
                        payrollEmployeeIds: [id],
                      })
                    }
                    fitToContent
                    maxHeight="min(70vh, calc(100vh - 360px))"
                  />
                ) : null}
              </TableLayout>
            </div>
            {!hasEmployees && (
              <TableEmptyState
                className="payroll-details-section__table-empty-state"
                text={loading ? 'Getting data...' : 'No employees in payroll'}
              />
            )}
          </div>
          {/* <div className="create-payroll-page__totals">
            <div className="create-payroll-page__totals__items">
              {Object.keys(totals).map((key, i) => {
                return (
                  <TotalCard
                    key={key}
                    loading={loading && !hasEmployees}
                    title={key}
                    type={i === 0 ? 'primary' : 'secondary'}
                    value={`${currency} ${Util.formatMoneyNumber(totals[key])}`}
                  />
                );
              })}
            </div>
          </div> */}
        </>
      )}
    </DashboardLayoutV2>
  );
};

export default withAuth(PayDetails, ['Payroll', 'read']);
