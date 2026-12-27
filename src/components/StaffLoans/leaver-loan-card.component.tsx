import Link from 'next/link';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { StaffLoanOutstanding } from 'src/api/types';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { loanMoney } from './staff-loan.helpers';

/**
 * What someone who is leaving still owes (M16-05). Only for people who can
 * see payroll: an exit checklist is open to more of HR than loans are.
 */
export const LeaverLoanCard = ({ employeeId }: { employeeId: string }) => {
  const administrator = useAppSelector((state) => state.administrator);
  const allowed =
    isFeatureOn('staffLoans') &&
    Util.canActivate([['Payroll', 'read']], administrator);
  const [owed, setOwed] = useState<StaffLoanOutstanding | null>(null);

  useEffect(() => {
    if (!allowed) return undefined;
    let current = true;
    setOwed(null);
    $api.staffLoan
      .getOutstanding(employeeId)
      .then((answer) => current && setOwed(answer))
      .catch((error) => {
        // 404: the company does not have staff loans
        if (current && HttpError.parse(error).status !== 404) {
          notifyLoadError(error, 'Staff loan not loaded');
        }
      });

    return () => {
      current = false;
    };
  }, [allowed, employeeId]);

  if (!owed?.loans.length) return null;

  return (
    <OnboardingCard
      title="Staff loan"
      note="Only people who can see payroll see this."
    >
      <dl className="onboarding-facts">
        <div>
          <dt>Left to repay</dt>
          <dd>{loanMoney(owed.totalKobo)}</dd>
        </div>
        {owed.inPayrollKobo > 0 && (
          <div>
            <dt>Of that, already in a payroll</dt>
            <dd>{loanMoney(owed.inPayrollKobo)}</dd>
          </div>
        )}
      </dl>
      <p>
        SparkPay does not take this from their final pay by itself. Agree it
        with them first.
      </p>
      {owed.loans.map(({ loanId }) => (
        <Link key={loanId} href={`/staff-loans/${loanId}`}>
          <a className="onboarding-link">Open the loan</a>
        </Link>
      ))}
    </OnboardingCard>
  );
};
