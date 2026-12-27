import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, PropsWithChildren, useState } from 'react';
import { $api } from 'src/api';
import { LoanPeriod, StaffLoan } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import {
  loanMoney,
  newRequestId,
  periodLabel,
  toKobo,
} from './staff-loan.helpers';

type IDone = { onDone(): void };
type IAction = IDone & { loan: StaffLoan };

type ILoanForm = IDone & {
  submit: string;
  failed: string;
  /** False when a box needs fixing first. */
  check?(): boolean;
  send(): Promise<unknown>;
};

/** The parts every form here shares: one try at a time, and what went wrong. */
const LoanForm = ({
  submit,
  failed,
  check,
  send,
  onDone,
  children,
}: PropsWithChildren<ILoanForm>) => {
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    if (check && !check()) return;
    setSaving(true);
    try {
      await send();
      onDone();
    } catch (error) {
      setFailure(error);
      setSaving(false);
    }
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      {children}
      <FormError error={failure} title={failed} />
      <Button
        label={submit}
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};

export const PauseLoanForm = ({ loan, onDone }: IAction) => {
  const [note, setNote] = useState('');

  return (
    <LoanForm
      submit="Pause repayments"
      failed="Repayments not paused"
      send={() => $api.staffLoan.pause(loan.id, note.trim() || undefined)}
      onDone={onDone}
    >
      <p>
        Nothing will be taken from payrolls you create from now on. A payroll
        you have already created still takes its repayment.
      </p>
      <InputV2
        label="Note (optional)"
        id="pause_note"
        labelFor="pause_note"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </LoanForm>
  );
};

export const SkipMonthForm = ({
  loan,
  months,
  onDone,
}: IAction & { months: LoanPeriod[] }) => {
  const [chosen, setChosen] = useState(0);

  return (
    <LoanForm
      submit="Skip this month"
      failed="Month not skipped"
      check={() => !!months[chosen]}
      send={() => $api.staffLoan.skip(loan.id, months[chosen])}
      onDone={onDone}
    >
      <label className="ask-hr__field">
        Month to skip
        <select
          value={chosen}
          onChange={(e) => setChosen(Number(e.target.value))}
        >
          <Options
            options={months.map((month, index) => ({
              value: String(index),
              label: periodLabel(month),
            }))}
          />
        </select>
      </label>
      <p>
        Nothing is taken that month, and the loan ends one month later. You can
        undo this until you create that month&apos;s payroll.
      </p>
    </LoanForm>
  );
};

export const EarlyRepaymentForm = ({ loan, onDone }: IAction) => {
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [requestId] = useState(newRequestId);

  const check = () => {
    const kobo = toKobo(amount);
    const problems: Record<string, string> = {};
    if (kobo === null) problems.amount = 'Enter an amount, such as 150,000.';
    else if (kobo > loan.balanceKobo) {
      problems.amount = `Only ${loanMoney(loan.balanceKobo)} is left to repay.`;
    }
    if (!paidOn) problems.paidOn = 'Choose the day it was paid.';
    if (!method.trim()) problems.method = 'Say how it was paid.';
    setErrors(problems);

    return !Object.keys(problems).length;
  };

  return (
    <LoanForm
      submit="Record repayment"
      failed="Repayment not recorded"
      check={check}
      send={() =>
        $api.staffLoan.repayEarly(loan.id, {
          amountKobo: toKobo(amount) as number,
          paidOn,
          method: method.trim(),
          reference: reference.trim() || undefined,
          requestId,
        })
      }
      onDone={onDone}
    >
      <p>
        Use this when the employee has paid you directly. SparkPay does not move
        any money. {loanMoney(loan.balanceKobo)} is left to repay.
      </p>
      <InputV2
        label="Amount paid"
        id="early_amount"
        labelFor="early_amount"
        inputMode="decimal"
        value={amount}
        error={errors.amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <InputV2
        label="Date paid"
        id="early_paid_on"
        labelFor="early_paid_on"
        type="date"
        value={paidOn}
        error={errors.paidOn}
        onChange={(e) => setPaidOn(e.target.value)}
      />
      <InputV2
        label="How it was paid"
        id="early_method"
        labelFor="early_method"
        placeholder="Bank transfer"
        maxLength={60}
        value={method}
        error={errors.method}
        onChange={(e) => setMethod(e.target.value)}
      />
      <InputV2
        label="Reference (optional)"
        id="early_reference"
        labelFor="early_reference"
        maxLength={100}
        value={reference}
        onChange={(e) => setReference(e.target.value)}
      />
    </LoanForm>
  );
};

export const NewTermsForm = ({ loan, onDone }: IAction) => {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  const check = () => {
    const kobo = toKobo(amount);
    let problem = '';
    if (kobo === null) problem = 'Enter an amount, such as 150,000.';
    else if (kobo === loan.instalmentKobo) {
      problem = 'This is what they repay now.';
    }
    setError(problem);

    return !problem;
  };

  return (
    <LoanForm
      submit="Offer new terms"
      failed="New terms not offered"
      check={check}
      send={() =>
        $api.staffLoan.proposeTerms(loan.id, {
          instalmentKobo: toKobo(amount) as number,
        })
      }
      onDone={onDone}
    >
      <p>
        They repay {loanMoney(loan.instalmentKobo)} a month now. That carries on
        until they sign the new amount.
      </p>
      <InputV2
        label="New monthly repayment"
        id="terms_amount"
        labelFor="terms_amount"
        inputMode="decimal"
        value={amount}
        error={error}
        onChange={(e) => setAmount(e.target.value)}
      />
    </LoanForm>
  );
};

export const WriteOffForm = ({ loan, onDone }: IAction) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const check = () => {
    setError(reason.trim() ? '' : 'Say why you are writing it off.');

    return !!reason.trim();
  };

  return (
    <LoanForm
      submit="Write off the loan"
      failed="Loan not written off"
      check={check}
      send={() => $api.staffLoan.writeOff(loan.id, reason.trim())}
      onDone={onDone}
    >
      <p>
        The employee will not have to repay the {loanMoney(loan.balanceKobo)}{' '}
        that is left. This cannot be undone.
      </p>
      <InputV2
        label="Reason (the employee does not see this)"
        id="write_off_reason"
        labelFor="write_off_reason"
        maxLength={300}
        value={reason}
        error={error}
        onChange={(e) => setReason(e.target.value)}
      />
    </LoanForm>
  );
};

const FORMS = {
  pause: { title: 'Pause repayments', Form: PauseLoanForm },
  skip: { title: 'Skip a month', Form: SkipMonthForm },
  early: { title: 'Record an early repayment', Form: EarlyRepaymentForm },
  terms: { title: 'Change the monthly repayment', Form: NewTermsForm },
  writeOff: { title: 'Write off this loan', Form: WriteOffForm },
};
export type LoanAction = keyof typeof FORMS;

type ILoanActionModal = {
  action: LoanAction;
  loan: StaffLoan;
  months: LoanPeriod[];
};

export const LoanActionModal = NiceModal.create(
  ({ action, loan, months }: ILoanActionModal) => {
    const { title, Form } = FORMS[action];

    return (
      <ModalLayout title={title}>
        {(modal) => (
          <Form
            loan={loan}
            months={months}
            onDone={() => {
              modal.resolve(true);
              setTimeout(modal.hide, 10);
            }}
          />
        )}
      </ModalLayout>
    );
  },
);
