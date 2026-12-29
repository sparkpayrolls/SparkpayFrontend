import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { ApprovalPerson, LeaveStandIn } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { dayOf } from '../TimeTracking/timesheet.helpers';
import { rangeWords } from './leave-request.helpers';

type Errors = Partial<Record<'manager' | 'standIn' | 'from' | 'to', string>>;

export const StandInModal = NiceModal.create(
  (props: { manager?: ApprovalPerson; until?: string }) => (
    <ModalLayout title="Set a stand-in">
      {(modal) => (
        <StandInForm
          {...props}
          onSaved={(saved) => {
            modal.resolve(saved);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

/**
 * HR chooses who decides leave for a manager's team, and when (M04-11). The
 * stand-in decides leave only, for that team only, only in those days.
 */
export const StandInForm = ({
  manager,
  until,
  onSaved,
}: {
  manager?: ApprovalPerson;
  until?: string;
  // eslint-disable-next-line no-unused-vars
  onSaved(standIn: LeaveStandIn): void;
}) => {
  const today = dayOf(new Date());
  const [managerId, setManagerId] = useState(manager?.id || '');
  const [standInId, setStandInId] = useState('');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(until && until >= today ? until : today);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {
      ...(managerId ? {} : { manager: 'Choose the line manager.' }),
      ...(standInId ? {} : { standIn: 'Choose who stands in.' }),
      ...(standInId && standInId === managerId
        ? { standIn: 'Choose someone other than the manager.' }
        : {}),
      ...(from && from >= today ? {} : { from: 'Choose today or a later day.' }),
      ...(to && to >= from
        ? {}
        : { to: 'Choose a last day on or after the first day.' }),
    };
    setErrors(found);
    setError(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const saved = await $api.leave.addStandIn({
        managerEmployeeId: managerId,
        standInEmployeeId: standInId,
        from,
        to,
      });
      toast.success('Stand-in set');
      onSaved(saved);
    } catch (thrown) {
      setError(thrown);
      setSaving(false);
    }
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <p>
        The stand-in decides leave for this manager&apos;s team, and only on
        these days. Claims, loans, bank and pay approvals do not move to them.
      </p>
      {manager ? (
        <InputV2
          label="Line manager"
          id="stand_in_manager"
          labelFor="stand_in_manager"
          value={personName(manager)}
          disabled
        />
      ) : (
        <EmployeeSelect
          label="Line manager"
          value={managerId}
          error={errors.manager}
          onChange={setManagerId}
        />
      )}
      <EmployeeSelect
        label="Who stands in"
        value={standInId}
        error={errors.standIn}
        onChange={setStandInId}
      />
      <InputV2
        label="First day"
        id="stand_in_from"
        labelFor="stand_in_from"
        type="date"
        value={from}
        error={errors.from}
        onChange={(e) => setFrom(e.target.value)}
      />
      <InputV2
        label="Last day"
        id="stand_in_to"
        labelFor="stand_in_to"
        type="date"
        value={to}
        error={errors.to}
        onChange={(e) => setTo(e.target.value)}
      />
      <FormError error={error} title="Stand-in not set" />
      <Button
        label="Set stand-in"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};

export const StandInsModal = NiceModal.create(
  ({ canWrite }: { canWrite: boolean }) => (
    <ModalLayout title="Stand-ins for leave">
      {() => <StandInList canWrite={canWrite} />}
    </ModalLayout>
  ),
);

/** Every stand-in now and to come; HR may add or remove one (M04-11). */
export const StandInList = ({ canWrite }: { canWrite: boolean }) => {
  const [standIns, setStandIns] = useState<LeaveStandIn[] | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setStandIns(await $api.leave.getStandIns());
    } catch (thrown) {
      setFailed(thrown);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (standIn: LeaveStandIn) => {
    setBusy(standIn.id);
    try {
      await $api.leave.removeStandIn(standIn.id);
      toast.success('Stand-in removed');
      await load();
    } catch (thrown) {
      notifyError(thrown, 'Stand-in not removed');
    } finally {
      setBusy(null);
    }
  };

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="Stand-ins not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!standIns) return <p role="status">Loading the stand-ins</p>;

  return (
    <div className="onboarding-fields">
      {canWrite && (
        <Button
          label="Add a stand-in"
          primary
          onClick={() => NiceModal.show(StandInModal, {}).then(load)}
        />
      )}
      {standIns.length === 0 && (
        <p className="leave__hint">Nobody is standing in for a manager.</p>
      )}
      <ul className="leave-people">
        {standIns.map((standIn) => (
          <li key={standIn.id} className="leave-people__row">
            <span>
              <strong>
                {`${personName(standIn.standIn)} for ${personName(
                  standIn.manager,
                )}`}
              </strong>
              <span className="leave__hint">
                {`${rangeWords(standIn.from, standIn.to)}${
                  standIn.setBy === 'manager' ? ', set by the manager' : ''
                }`}
              </span>
            </span>
            {canWrite && (
              <Button
                label="Remove"
                disabled={busy === standIn.id}
                onClick={() => remove(standIn)}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
