import { FormEvent, PropsWithChildren, useState } from 'react';
import { HttpError } from 'src/api/repo/http.error';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { termWords } from './staff-loan.helpers';

type ILoanForm = {
  onDone(): void;
  submit: string;
  failed: string;
  /** False when a box needs fixing first. */
  check?(): boolean;
  send(): Promise<unknown>;
};

/** The parts every form here shares: one try at a time, and what went wrong. */
export const LoanForm = ({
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

  const reasons = termWords((failure as HttpError | null)?.problems ?? []);

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      {children}
      <FormError error={reasons ? null : failure} title={failed} />
      {reasons && (
        <p className="text__danger" role="alert">
          {reasons}
        </p>
      )}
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
