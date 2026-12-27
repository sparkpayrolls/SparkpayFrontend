import NiceModal from '@ebay/nice-modal-react';
import { useRef, useState } from 'react';
import { $api } from 'src/api';
import { StaffLoan, StaffLoanTerms } from 'src/api/types';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { LoanForm } from './loan-form.component';
import { useLoanTerms } from './loan-terms-fields.component';
import { loanMoney } from './staff-loan.helpers';

type IDecision = { loan: StaffLoan; onDone(): void };

export const DeclineLoanForm = ({ loan, onDone }: IDecision) => {
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const check = () => {
    setError(comment.trim() ? '' : 'Say why, so they know what to do next.');

    return !!comment.trim();
  };

  return (
    <LoanForm
      submit="Decline request"
      failed="Request not declined"
      check={check}
      send={() => $api.staffLoan.decide(loan.id, false, comment.trim())}
      onDone={onDone}
    >
      <InputV2
        label="Reason (the employee sees this)"
        id="decline_reason"
        labelFor="decline_reason"
        maxLength={300}
        value={comment}
        error={error}
        onChange={(e) => setComment(e.target.value)}
      />
    </LoanForm>
  );
};

export const RequestTermsForm = ({ loan, onDone }: IDecision) => {
  const { read, fields } = useLoanTerms(loan);
  const terms = useRef<StaffLoanTerms | null>(null);

  return (
    <LoanForm
      submit="Save terms"
      failed="Terms not saved"
      check={() => {
        terms.current = read();

        return !!terms.current;
      }}
      send={() =>
        $api.staffLoan.setRequestTerms(loan.id, terms.current as StaffLoanTerms)
      }
      onDone={onDone}
    >
      <p>
        The employee sees and signs these terms. If someone has already approved
        this request, it needs approving again.
      </p>
      {fields}
    </LoanForm>
  );
};

export const PaidOutsideForm = ({ loan, onDone }: IDecision) => {
  const [paidOn, setPaidOn] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const check = () => {
    const problems: Record<string, string> = {};
    if (!paidOn) problems.paidOn = 'Choose the day you paid it.';
    if (!method.trim()) problems.method = 'Say how you paid it.';
    setErrors(problems);

    return !Object.keys(problems).length;
  };

  return (
    <LoanForm
      submit="Record payment"
      failed="Payment not recorded"
      check={check}
      send={() =>
        $api.staffLoan.paidOutside(loan.id, {
          paidOn,
          outsideMethod: method.trim(),
          reference: reference.trim() || undefined,
        })
      }
      onDone={onDone}
    >
      <p>
        Use this only after you have paid {loanMoney(loan.principalKobo)} to the
        employee yourself. SparkPay does not move any money, and repayments
        start after this. It cannot be undone.
      </p>
      <InputV2
        label="Date paid"
        id="payout_paid_on"
        labelFor="payout_paid_on"
        type="date"
        value={paidOn}
        error={errors.paidOn}
        onChange={(e) => setPaidOn(e.target.value)}
      />
      <InputV2
        label="How you paid it"
        id="payout_method"
        labelFor="payout_method"
        placeholder="Bank transfer"
        maxLength={60}
        value={method}
        error={errors.method}
        onChange={(e) => setMethod(e.target.value)}
      />
      <InputV2
        label="Reference (optional)"
        id="payout_reference"
        labelFor="payout_reference"
        maxLength={100}
        value={reference}
        onChange={(e) => setReference(e.target.value)}
      />
    </LoanForm>
  );
};

export const CancelLoanForm = ({ loan, onDone }: IDecision) => {
  const [note, setNote] = useState('');

  return (
    <LoanForm
      submit="Cancel loan"
      failed="Loan not cancelled"
      send={() => $api.staffLoan.cancel(loan.id, note.trim() || undefined)}
      onDone={onDone}
    >
      <p>
        Nothing has been paid out. The employee is told that the loan will not
        go ahead, and can no longer sign it.
      </p>
      <InputV2
        label="Note for your records (optional)"
        id="cancel_note"
        labelFor="cancel_note"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </LoanForm>
  );
};

const FORMS = {
  decline: { title: 'Decline this request', Form: DeclineLoanForm },
  requestTerms: { title: 'Change the terms', Form: RequestTermsForm },
  paidOutside: { title: 'Record that you paid it', Form: PaidOutsideForm },
  cancel: { title: 'Cancel this loan', Form: CancelLoanForm },
};
export type LoanDecision = keyof typeof FORMS;

export const LoanDecisionModal = NiceModal.create(
  ({ decision, loan }: { decision: LoanDecision; loan: StaffLoan }) => {
    const { title, Form } = FORMS[decision];

    return (
      <ModalLayout title={title}>
        {(modal) => (
          <Form
            loan={loan}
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
