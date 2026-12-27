import { FormEvent, useState } from 'react';
import { ExpenseCategory, ExpenseCategoryInput } from 'src/api/types';
import { Button } from '@/components/Button/Button.component';
import { HrChoice } from '@/components/HrPage/hr-page.component';
import { FormError } from '@/components/Shared/form-error.component';
import { nairaText, toKobo } from './claim.helpers';

type IExpenseCategoryForm = {
  /** the category to change; a new one is added when left out */
  category?: ExpenseCategory;
  onSave: (_category: ExpenseCategoryInput) => Promise<void>;
};

type Problems = Partial<Record<'claim' | 'month' | 'receipt', string>>;

const NOT_AN_AMOUNT = 'Enter an amount, or leave it empty for no limit.';

export const ExpenseCategoryForm = ({
  category,
  onSave,
}: IExpenseCategoryForm) => {
  const [name, setName] = useState(category?.name ?? '');
  const [claimLimit, setClaimLimit] = useState(
    nairaText(category?.claimLimitKobo ?? null),
  );
  const [monthlyLimit, setMonthlyLimit] = useState(
    nairaText(category?.monthlyLimitKobo ?? null),
  );
  const [receipt, setReceipt] = useState<'always' | 'above' | ''>(
    category ? (category.receiptAboveKobo ? 'above' : 'always') : '',
  );
  const [receiptAbove, setReceiptAbove] = useState(
    category?.receiptAboveKobo ? nairaText(category.receiptAboveKobo) : '',
  );
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const claimLimitKobo = claimLimit.trim() ? toKobo(claimLimit) : null;
    const monthlyLimitKobo = monthlyLimit.trim() ? toKobo(monthlyLimit) : null;
    const receiptAboveKobo = receipt === 'above' ? toKobo(receiptAbove) : 0;
    const found: Problems = {};
    if (claimLimit.trim() && !claimLimitKobo) found.claim = NOT_AN_AMOUNT;
    if (monthlyLimit.trim() && !monthlyLimitKobo) found.month = NOT_AN_AMOUNT;
    if (
      claimLimitKobo &&
      monthlyLimitKobo &&
      claimLimitKobo > monthlyLimitKobo
    ) {
      found.claim = 'This cannot be more than the monthly limit.';
    }
    if (!receipt) found.receipt = 'Choose when a receipt is needed.';
    if (receipt === 'above' && !receiptAboveKobo) {
      found.receipt = 'Enter an amount, such as 5,000.';
    }
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      // closes this form when it works
      await onSave({
        name: name.trim(),
        claimLimitKobo,
        monthlyLimitKobo,
        receiptAboveKobo: receiptAboveKobo ?? 0,
      });
    } catch (error) {
      setFailure(error);
      setSaving(false);
    }
  };

  const amount = (
    label: string,
    value: string,
    onChange: (_text: string) => void,
    problem: string | undefined,
    id: string,
  ) => (
    <div>
      <label className="ask-hr__field">
        {label}
        <input
          inputMode="decimal"
          value={value}
          aria-invalid={!!problem}
          aria-describedby={id}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <p id={id} className="onboarding-problem">
        {problem}
      </p>
    </div>
  );

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <label className="ask-hr__field">
        Name
        <input
          value={name}
          maxLength={60}
          placeholder="Fuel"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {amount(
        'Limit for one claim (₦, optional)',
        claimLimit,
        setClaimLimit,
        problems.claim,
        'expense_claim_problem',
      )}
      {amount(
        'Limit for one person in a month (₦, optional)',
        monthlyLimit,
        setMonthlyLimit,
        problems.month,
        'expense_month_problem',
      )}
      <p className="hr-hint">
        A claim over a limit can still be sent. It is marked for whoever decides
        it.
      </p>
      <HrChoice
        name="expense_receipt"
        legend="When a receipt is needed"
        options={[
          {
            label: 'Always',
            checked: receipt === 'always',
            onChoose: () => setReceipt('always'),
          },
          {
            label: 'Only above an amount',
            checked: receipt === 'above',
            onChoose: () => setReceipt('above'),
          },
        ]}
      />
      {receipt === 'above' ? (
        <>
          {amount(
            'Needs a receipt above (₦)',
            receiptAbove,
            setReceiptAbove,
            problems.receipt,
            'expense_receipt_problem',
          )}
          <p className="hr-hint">
            Up to that amount, your employee confirms that they spent it for
            work.
          </p>
        </>
      ) : (
        <p role="alert" className="onboarding-problem">
          {problems.receipt}
        </p>
      )}
      <FormError error={failure} title="Not saved" />
      <Button
        label="Save"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving || !name.trim()}
      />
    </form>
  );
};
