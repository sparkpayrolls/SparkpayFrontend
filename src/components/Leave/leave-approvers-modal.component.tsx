import NiceModal from '@ebay/nice-modal-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LeaveApprovalSettings } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { administratorName } from '../AskHr/ask-hr.helpers';
import { useAdministrators } from '../AskHr/use-administrators';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { Dropdown } from '../Controls';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import {
  fromChoice,
  MANAGER_LEVEL_OPTIONS,
  ManagerLevelChoice,
  routeWords,
  SECOND_STEP_OPTIONS,
  SecondStepChoice,
  toChoice,
  toLevels,
} from './leave-approval.helpers';

export const LeaveApproversModal = NiceModal.create(
  ({ canChange }: { canChange: boolean }) => (
    <ModalLayout title="Who approves leave">
      {() => <LeaveApproversPanel canChange={canChange} />}
    </ModalLayout>
  ),
);

/**
 * How many managers approve leave, 1 to 3, and the step after HR (M04-13).
 * Leave only: every other request keeps one manager.
 */
export const LeaveApproversPanel = ({ canChange }: { canChange: boolean }) => {
  const administrator = useAppSelector((state) => state.administrator);
  // naming someone needs the list of administrators
  const canList = Util.canActivate([['Administrator', 'read']], administrator);
  const administrators = useAdministrators(canChange && canList);
  const [saved, setSaved] = useState<LeaveApprovalSettings | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [levels, setLevels] = useState<ManagerLevelChoice>('1');
  const [after, setAfter] = useState<SecondStepChoice>('none');
  const [chosen, setChosen] = useState('');
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const show = (settings: LeaveApprovalSettings) => {
    setSaved(settings);
    setLevels(String(settings.managerLevels) as ManagerLevelChoice);
    setAfter(toChoice(settings.secondStep));
    setChosen(settings.secondStepAdministrator?.id || '');
  };

  const load = useCallback(async () => {
    setFailed(null);
    try {
      show(await $api.leave.getApprovalSettings());
    } catch (thrown) {
      setFailed(thrown);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const adminOptions = useMemo(() => {
    const options = administrators.map((one) => ({
      value: one.id,
      label: administratorName(one),
    }));
    // the saved one stays, even when the list cannot be read
    const current = saved?.secondStepAdministrator;
    if (current && !options.some(({ value }) => value === current.id)) {
      options.unshift({ value: current.id, label: personName(current) });
    }

    return options;
  }, [administrators, saved]);

  const chosenName = adminOptions.find(({ value }) => value === chosen)?.label;

  const save = async () => {
    setError(null);
    if (after === 'administrator' && !chosen) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setBusy(true);
    try {
      show(
        await $api.leave.saveApprovalSettings({
          managerLevels: toLevels(levels),
          secondStep: fromChoice(after),
          administratorId: after === 'administrator' ? chosen : undefined,
        }),
      );
      toast.success('Who approves leave is saved');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setBusy(false);
    }
  };

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="Not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!saved) return <p role="status">Loading who approves leave</p>;

  if (!canChange) {
    return (
      <div className="onboarding-fields">
        <p>
          {routeWords(
            saved.managerLevels,
            saved.secondStep,
            saved.secondStepAdministrator
              ? personName(saved.secondStepAdministrator)
              : undefined,
          )}
        </p>
        <p className="leave__hint">
          Only an admin who can change employee records can change this.
        </p>
      </div>
    );
  }

  return (
    <div className="onboarding-fields">
      <Dropdown
        label="How many managers approve leave"
        size="form"
        value={levels}
        options={MANAGER_LEVEL_OPTIONS}
        onChange={setLevels}
        hint="If someone has fewer managers above them, the ones there are approve. A manager who has left, is deactivated or is the person asking is passed over."
      />
      <Dropdown
        label="Step after HR"
        size="form"
        value={after}
        options={SECOND_STEP_OPTIONS}
        onChange={(next) => {
          setAfter(next);
          setMissing(false);
        }}
        hint="An extra approval once HR has approved."
      />
      {after === 'administrator' && (
        <Dropdown
          label="Administrator"
          size="form"
          value={chosen}
          options={adminOptions}
          placeholder="Choose an administrator"
          onChange={(next) => {
            setChosen(next);
            setMissing(false);
          }}
          error={missing ? 'Choose an administrator.' : undefined}
          hint={
            canList
              ? undefined
              : 'To choose someone else, you need to be able to see administrators.'
          }
        />
      )}
      <p aria-live="polite">
        {routeWords(toLevels(levels), fromChoice(after), chosenName)}
      </p>
      <p className="leave__hint">
        Requests already sent keep the managers they were sent to. Claims,
        loans and other requests keep one manager.
      </p>
      <FormError error={error} title="Not saved" />
      <div className="leave__actions">
        <Button
          label="Save"
          primary
          showSpinner={busy}
          disabled={busy}
          onClick={save}
        />
      </div>
    </div>
  );
};
