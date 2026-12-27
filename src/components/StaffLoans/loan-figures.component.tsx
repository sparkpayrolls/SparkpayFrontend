import Link from 'next/link';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { StaffLoanSummary } from 'src/api/types';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { HrFigures, HrSection } from '../HrPage/hr-page.component';
import { TableV2 } from '../Table/Table.component';
import { loanMoney, missedReason, periodLabel } from './staff-loan.helpers';

/** What is owed to the company, and the months payroll did not take. */
export const LoanFigures = () => {
  const [summary, setSummary] = useState<StaffLoanSummary | null>(null);

  useEffect(() => {
    let current = true;
    $api.staffLoan
      .getSummary()
      .then((answer) => current && setSummary(answer))
      .catch((error) => current && notifyLoadError(error, 'Totals not loaded'));

    return () => {
      current = false;
    };
  }, []);

  if (!summary) return null;
  const { missed } = summary;

  return (
    <>
      <HrFigures
        items={[
          {
            label: `Left to repay on ${summary.runningLoans} ${
              summary.runningLoans === 1 ? 'loan' : 'loans'
            }`,
            value: loanMoney(summary.outstandingKobo),
          },
          {
            label: `Still to take in ${periodLabel(summary.period)}`,
            value: loanMoney(summary.dueThisMonthKobo),
          },
          {
            label: `Taken in ${periodLabel(summary.period)}`,
            value: loanMoney(summary.takenThisMonthKobo),
          },
          {
            label: 'Missed repayments',
            value: missed.months
              ? `${missed.months} (${loanMoney(missed.amountKobo)})`
              : '0',
          },
        ]}
      />
      {missed.latest.length > 0 && (
        <HrSection title="Latest missed repayments">
          <TableV2>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Payroll</th>
                <th>Amount</th>
                <th className="hr-table__wide">Why</th>
              </tr>
            </thead>
            <tbody>
              {missed.latest.map((row) => (
                <tr key={`${row.loanId} ${periodLabel(row.period)}`}>
                  <td>
                    <Link href={`/staff-loans/${row.loanId}`}>
                      <a>{personName(row.employee)}</a>
                    </Link>
                  </td>
                  <td>{periodLabel(row.period)}</td>
                  <td>{loanMoney(row.amountKobo)}</td>
                  <td className="hr-table__wide">{missedReason(row.reason)}</td>
                </tr>
              ))}
            </tbody>
          </TableV2>
        </HrSection>
      )}
    </>
  );
};
