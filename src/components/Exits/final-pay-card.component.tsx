import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Exit, FinalPay } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { HrNotice } from '../HrPage/hr-page.component';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { isSwitchedOff, STATUS_CHIPS } from './final-pay.helpers';
import { FinalPayFigures } from './final-pay-figures.component';
import { FinalPayForm } from './final-pay-form.component';
import { StatementSection } from './statement-section.component';

type Failure = { error: unknown; title: string };

/**
 * A leaver's final pay (G-09), for people with Payroll access. The server
 * works out every figure; HR checks them and confirms.
 */
export const FinalPayCard = ({
  exit,
  canWrite,
}: {
  exit: Exit;
  canWrite: boolean;
}) => {
  const [pay, setPay] = useState<FinalPay | null>(null);
  const [isOff, setIsOff] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPay(await $api.exit.getFinalPay(exit.id));
    } catch (error) {
      setIsOff(isSwitchedOff(error));
      setFailure({ error, title: 'Final pay not loaded' });
    }
  }, [exit.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (isOff) return null;
  if (!pay) {
    return failure ? (
      <OnboardingCard title="Final pay">
        <div className="onboarding-fields">
          <FormError {...failure} />
          <Button
            label="Try again"
            aria-label="Load final pay again"
            onClick={() => {
              setFailure(null);
              load();
            }}
          />
        </div>
      </OnboardingCard>
    ) : null;
  }

  const undo = async () => {
    const sure = await confirmation({
      title: 'Take final pay out of payroll?',
      text: 'Every line is removed, the part month too. Until you add it again, payroll pays them for the whole month.',
      okText: 'Take out',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    setFailure(null);
    try {
      await $api.exit.undoFinalPay(exit.id);
      toast.success('Final pay taken out of payroll');
    } catch (error) {
      setFailure({ error, title: 'Final pay not taken out' });
    }
    // after a refusal too: some lines may have changed
    await load();
    setBusy(false);
  };

  const isDraft = pay.status === 'draft';

  return (
    <OnboardingCard
      title="Final pay"
      note={`Goes into payroll for ${pay.period.month} ${pay.period.year}. Only people with Payroll access see this.`}
      aside={<StatusChip {...STATUS_CHIPS[pay.status]} />}
    >
      <div className="onboarding-fields">
        {pay.status !== 'paid' && (
          <HrNotice>
            Do not deactivate them until their final payroll is paid. Payroll
            pays only people who are active.
          </HrNotice>
        )}
        {isDraft && canWrite && (
          <FinalPayForm exit={exit} start={pay} onChange={setPay} />
        )}
        {isDraft && !canWrite && <p>Nobody has added their final pay yet.</p>}
        {!isDraft && (
          <>
            <FinalPayFigures pay={pay} />
            <FormError
              error={failure?.error}
              title={failure?.title || ''}
            />
            {pay.status !== 'paid' && canWrite && (
              <>
                <p>
                  To change anything, the part month too, take final pay out
                  first. The payroll screen cannot change the part month.
                </p>
                <div className="onboarding__actions">
                  <Button
                    label="Take final pay out"
                    danger
                    onClick={undo}
                    showSpinner={busy}
                    disabled={busy}
                  />
                </div>
              </>
            )}
            <StatementSection
              key={pay.status}
              exitId={exit.id}
              canWrite={canWrite}
            />
          </>
        )}
      </div>
    </OnboardingCard>
  );
};
