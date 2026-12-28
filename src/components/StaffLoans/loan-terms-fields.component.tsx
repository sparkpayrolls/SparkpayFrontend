import { useState } from 'react';
import { StaffLoanTerms } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { InputV2 } from '../Input/Input.component';
import {
  loanMoney,
  monthChoices,
  monthsToRepay,
  periodLabel,
  samePeriod,
  toKobo,
} from './staff-loan.helpers';

type Start = {
  principalKobo: number;
  instalmentKobo: number;
  startPeriod: { month: string; year: number };
};

/** The amount, the monthly repayment and the first month, in two forms. */
export const useLoanTerms = (start?: Start) => {
  const [months] = useState(monthChoices);
  const [amount, setAmount] = useState(
    start ? String(start.principalKobo / 100) : '',
  );
  const [repayment, setRepayment] = useState(
    start ? String(start.instalmentKobo / 100) : '',
  );
  const [first, setFirst] = useState(() =>
    Math.max(
      0,
      months.findIndex(
        (month) => !!start && samePeriod(month, start.startPeriod),
      ),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const principalKobo = toKobo(amount);
  const instalmentKobo = toKobo(repayment);

  /** The terms, or null after saying what to fix. */
  const read = (): StaffLoanTerms | null => {
    const problems: Record<string, string> = {};
    if (principalKobo === null) {
      problems.amount = 'Enter an amount, such as 150,000.';
    }
    if (instalmentKobo === null) {
      problems.repayment = 'Enter an amount, such as 50,000.';
    } else if (principalKobo !== null && instalmentKobo > principalKobo) {
      problems.repayment = 'This is more than the loan.';
    }
    setErrors(problems);
    if (Object.keys(problems).length) return null;

    return {
      principalKobo: principalKobo as number,
      instalmentKobo: instalmentKobo as number,
      startMonth: months[first].month,
      startYear: months[first].year,
    };
  };

  const count =
    principalKobo && instalmentKobo && instalmentKobo <= principalKobo
      ? monthsToRepay(principalKobo, instalmentKobo)
      : 0;
  const last = count
    ? (principalKobo as number) - (count - 1) * (instalmentKobo as number)
    : 0;

  const fields = (
    <>
      <InputV2
        label="Amount"
        id="terms_principal"
        labelFor="terms_principal"
        inputMode="decimal"
        value={amount}
        error={errors.amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <InputV2
        label="Monthly repayment"
        id="terms_repayment"
        labelFor="terms_repayment"
        inputMode="decimal"
        value={repayment}
        error={errors.repayment}
        onChange={(e) => setRepayment(e.target.value)}
      />
      <label className="ask-hr__field">
        First repayment
        <select
          value={first}
          onChange={(e) => setFirst(Number(e.target.value))}
        >
          <Options
            options={months.map((month, index) => ({
              value: String(index),
              label: `${periodLabel(month)} payroll`,
            }))}
          />
        </select>
      </label>
      {count > 0 && (
        <p>
          Repaid in {count === 1 ? '1 month' : `${count} months`}
          {last !== instalmentKobo && count > 1
            ? `, with ${loanMoney(last)} in the last one`
            : ''}
          . The employee pays no interest and no fee.
        </p>
      )}
    </>
  );

  return { read, fields, principalKobo };
};
