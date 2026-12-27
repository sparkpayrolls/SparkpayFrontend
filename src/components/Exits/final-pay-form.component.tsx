import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Exit, FinalPay, FinalPayInput } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { FormError } from '../Shared/form-error.component';
import {
  canPayNotice,
  canPaySeverance,
  checkFinalPay,
  EMPTY_DRAFT,
  FinalPayDraft,
  money,
  toFinalPayInput,
} from './final-pay.helpers';
import { FinalPayFigures } from './final-pay-figures.component';

type IFinalPayForm = {
  exit: Exit;
  /** with only the last month's pay, which needs no typing */
  start: FinalPay;
  // eslint-disable-next-line no-unused-vars
  onChange(pay: FinalPay): void;
};

/** Days and amounts in, the server's figures out, then into payroll. */
export const FinalPayForm = ({ exit, start, onChange }: IFinalPayForm) => {
  const [draft, setDraft] = useState<FinalPayDraft>(EMPTY_DRAFT);
  /** The figures on screen and exactly what they were worked out from. */
  const [shown, setShown] = useState<{
    pay: FinalPay;
    input: FinalPayInput;
  } | null>({ pay: start, input: toFinalPayInput(EMPTY_DRAFT) });
  const [problems, setProblems] = useState<ReturnType<typeof checkFinalPay>>(
    {},
  );
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState(false);

  const set = (change: Partial<FinalPayDraft>) => {
    setDraft((now) => ({ ...now, ...change }));
    setProblems({});
    // old figures must not be confirmed with new days
    setShown(null);
  };

  const preview = async (event: FormEvent) => {
    event.preventDefault();
    const found = checkFinalPay(draft);
    setProblems(found);
    setFailure(undefined);
    if (Object.keys(found).length) return;
    const input = toFinalPayInput(draft);
    setBusy(true);
    try {
      setShown({
        pay: await $api.exit.previewFinalPay(exit.id, input),
        input,
      });
    } catch (error) {
      setFailure({ error, title: 'Final pay not worked out' });
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    const totals = shown?.pay.totals;
    if (!shown || !totals) return;
    const { month, year } = shown.pay.period;
    const sure = await confirmation({
      title: 'Add final pay to payroll?',
      text: `Payroll for ${month} ${year} will pay ${
        exit.employee.name
      } ${money(totals.netKobo)}. You can take it out until that payroll is created.`,
      okText: 'Add to payroll',
      cancelText: 'Go back',
    });
    if (!sure) return;
    setBusy(true);
    setFailure(undefined);
    try {
      const pay = await $api.exit.confirmFinalPay(
        exit.id,
        shown.input,
        totals.netKobo,
      );
      toast.success('Final pay added to payroll');
      onChange(pay);
    } catch (error) {
      setFailure({ error, title: 'Final pay not added' });
      setShown(null);
      setBusy(false);
      // it may be there after all, such as when the connection dropped
      const now = await $api.exit.getFinalPay(exit.id).catch(() => null);
      if (now && now.status !== 'draft') onChange(now);
    }
  };

  const daysBox = (
    box: 'leave' | 'noticePaid' | 'noticeOwed',
    label: string,
    helper?: string,
  ) => (
    <InputV2
      label={label}
      id={`final_pay_${box}`}
      labelFor={`final_pay_${box}`}
      type="number"
      min={0}
      step={0.5}
      placeholder="0"
      value={draft[box]}
      error={problems[box]}
      helper={helper}
      onChange={(e) => set({ [box]: e.target.value })}
    />
  );
  const canAdd =
    !!shown?.pay.totals &&
    !shown.pay.blocked &&
    shown.pay.lines.length > 0 &&
    shown.pay.totals.netKobo >= 0;

  return (
    <>
      <form className="onboarding-fields" onSubmit={preview} noValidate>
        {daysBox(
          'leave',
          'Unused leave (days)',
          start.dailyRateKobo
            ? `One day is ${money(start.dailyRateKobo)}.`
            : undefined,
        )}
        {canPayNotice(exit) &&
          daysBox(
            'noticePaid',
            'Notice you pay instead of having it worked (days)',
          )}
        {daysBox('noticeOwed', 'Notice they did not work (days)')}
        {Number(draft.noticeOwed) > 0 && (
          <div>
            <label className="hr-choice">
              <input
                type="checkbox"
                checked={draft.allowed}
                aria-invalid={!!problems.allowed}
                onChange={(e) => set({ allowed: e.target.checked })}
              />
              I confirm that their contract lets us take this from their pay
            </label>
            {problems.allowed && (
              <p role="alert" className="final-pay-problem">
                {problems.allowed}
              </p>
            )}
          </div>
        )}
        {canPaySeverance(exit) && (
          <InputV2
            label="Severance (₦)"
            id="final_pay_severance"
            labelFor="final_pay_severance"
            type="number"
            min={0}
            step={0.01}
            placeholder="0"
            value={draft.severance}
            error={problems.severance}
            helper="Free of tax up to ₦ 50,000,000."
            onChange={(e) => set({ severance: e.target.value })}
          />
        )}
        <div className="onboarding__actions">
          <Button
            label="Work out final pay"
            type="submit"
            showSpinner={busy}
            disabled={busy}
          />
          <p role="status">
            {!shown && 'Work it out to see the figures before you add it.'}
          </p>
        </div>
      </form>
      <FormError error={failure?.error} title={failure?.title || ''} />
      {shown && (
        <>
          <FinalPayFigures pay={shown.pay} />
          {!shown.pay.blocked && !shown.pay.lines.length && (
            <p>
              They work to the end of the month, so payroll already pays all of
              it. Add days above if there is more to pay.
            </p>
          )}
          <div className="onboarding__actions">
            <Button
              label="Add to payroll"
              primary
              onClick={add}
              disabled={busy || !canAdd}
            />
          </div>
        </>
      )}
    </>
  );
};
