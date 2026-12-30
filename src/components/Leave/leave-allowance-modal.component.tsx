import NiceModal from '@ebay/nice-modal-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  LeaveAllowanceDue,
  LeaveAllowanceDuePerson,
  LeaveAllowanceSettings,
} from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import {
  Dropdown,
  Pages,
  SkeletonRows,
  Switch,
  TableMessage,
} from '../Controls';
import { money } from '../Exits/final-pay.helpers';
import { HrNotice } from '../HrPage/hr-page.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import {
  AllowanceErrors,
  AllowanceForm,
  allowanceErrors,
  allowanceSummary,
  AMOUNT_OPTIONS,
  dueStateLabel,
  formFromSettings,
  inputFromForm,
  MONTH_OPTIONS,
  monthsWords,
  PROBATION_OPTIONS,
  TRIGGER_OPTIONS,
} from './leave-allowance.helpers';
import { longDate } from './leave-request.helpers';

type Access = { canChange: boolean };

export const LeaveAllowanceModal = NiceModal.create(({ canChange }: Access) => (
  <ModalLayout title="Leave allowance">
    {() => <LeaveAllowancePanel canChange={canChange} />}
  </ModalLayout>
));

export const LeaveAllowanceDueModal = NiceModal.create(
  ({ canChange }: Access) => (
    <ModalLayout title="Who has not had leave allowance">
      {() => <LeaveAllowanceDuePanel canChange={canChange} />}
    </ModalLayout>
  ),
);

/** The words from the server that must stay beside the setting. */
const SettingWords = ({ settings }: { settings: LeaveAllowanceSettings }) => (
  <div className="flex flex-col gap-2" aria-label="About tax and pension">
    <p className="leave__hint">{settings.words.tax}</p>
    <p className="leave__hint">{settings.words.statutory}</p>
    <HrNotice tone="problem">{settings.words.pensionContracts}</HrNotice>
  </div>
);

/**
 * Leave allowance in pay (M04-12): on or off, how much, when, and during
 * probation. For people who can see payroll; changing it needs payroll
 * write.
 */
export const LeaveAllowancePanel = ({ canChange }: Access) => {
  const [settings, setSettings] = useState<LeaveAllowanceSettings | null>(
    null,
  );
  const [failed, setFailed] = useState<unknown>(null);
  const [form, setForm] = useState<AllowanceForm | null>(null);
  const [errors, setErrors] = useState<AllowanceErrors>({});
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const show = (loaded: LeaveAllowanceSettings) => {
    setSettings(loaded);
    setForm(formFromSettings(loaded));
  };

  const load = useCallback(async () => {
    setFailed(null);
    try {
      show(await $api.leave.getAllowanceSettings());
    } catch (thrown) {
      setFailed(thrown);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="Not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!settings || !form) {
    return <p role="status">Loading the leave allowance</p>;
  }

  const seeWho = () => NiceModal.show(LeaveAllowanceDueModal, { canChange });
  const whoButton = (
    <button type="button" className="onboarding-link" onClick={seeWho}>
      See who has not had it this year
    </button>
  );

  if (!canChange) {
    return (
      <div className="onboarding-fields">
        <p>{allowanceSummary(settings, money)}</p>
        <SettingWords settings={settings} />
        <p className="leave__hint">
          Only an admin who can change payroll can change this.
        </p>
        {settings.enabled && whoButton}
      </div>
    );
  }

  const set = <K extends keyof AllowanceForm>(
    key: K,
    value: AllowanceForm[K],
  ) => {
    setForm((now) => (now ? { ...now, [key]: value } : now));
    setErrors((now) => ({ ...now, [key]: undefined }));
  };

  const save = async () => {
    setError(null);
    const found = form.enabled ? allowanceErrors(form) : {};
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      show(await $api.leave.saveAllowanceSettings(inputFromForm(form)));
      toast.success('Leave allowance saved');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setBusy(false);
    }
  };

  const textField = (
    key: 'percent' | 'fixedNaira' | 'minWorkingDays',
    label: string,
    hint?: string,
  ) => (
    <label className="leave__field">
      {label}
      {hint && <span className="leave__hint">{hint}</span>}
      <input
        name={key}
        inputMode={key === 'minWorkingDays' ? 'numeric' : 'decimal'}
        value={form[key]}
        aria-invalid={!!errors[key]}
        onChange={(event) => set(key, event.target.value)}
      />
      {errors[key] && <span className="text__danger">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="onboarding-fields">
      <div className="leave-toggle">
        <div className="leave-toggle__row">
          <div>
            <p className="leave-toggle__label">Pay leave allowance</p>
            <p className="leave__hint">
              Once a year, to everyone on the annual leave policy. Off to
              start with.
            </p>
          </div>
          <Switch
            checked={form.enabled}
            label="Pay leave allowance"
            onChange={(on) => set('enabled', on)}
          />
        </div>
      </div>
      <SettingWords settings={settings} />
      {form.enabled && (
        <>
          <Dropdown
            label="How much"
            size="form"
            value={form.amountType}
            options={AMOUNT_OPTIONS}
            onChange={(value) => set('amountType', value)}
          />
          {form.amountType === 'percent' &&
            textField(
              'percent',
              'Percent of yearly basic pay',
              'Yearly basic is 12 times the monthly basic. 10 is common.',
            )}
          {form.amountType === 'percent' && settings.peopleWithoutBasic > 0 && (
            <HrNotice tone="problem">{settings.words.noBasic}</HrNotice>
          )}
          {form.amountType === 'fixed' &&
            textField('fixedNaira', 'Fixed amount in naira', 'Before tax.')}
          <Dropdown
            label="When it is paid"
            size="form"
            value={form.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(value) => set('trigger', value)}
            hint="With the salary of that month. In the first year it is the months worked, out of 12."
          />
          {form.trigger === 'leave' &&
            textField(
              'minWorkingDays',
              'Working days of leave, at least',
              'The first approved annual leave this long brings it.',
            )}
          {form.trigger === 'month' && (
            <Dropdown
              label="Month"
              size="form"
              value={form.month}
              options={MONTH_OPTIONS}
              placeholder="Choose a month"
              onChange={(value) => set('month', value)}
              error={errors.month}
            />
          )}
          <Dropdown
            label="During probation"
            size="form"
            value={form.probation}
            options={PROBATION_OPTIONS}
            onChange={(value) => set('probation', value)}
          />
        </>
      )}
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
      {settings.enabled && whoButton}
    </div>
  );
};

type Row = LeaveAllowanceDuePerson;

/**
 * Number 9: in the last two months of the leave year, who on annual leave
 * has not had it, to pay or skip one by one. Nothing is paid by itself.
 */
export const LeaveAllowanceDuePanel = ({ canChange }: Access) => {
  const [due, setDue] = useState<(LeaveAllowanceDue & { total: number }) | null>(
    null,
  );
  const [failed, setFailed] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; error: unknown }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setFailed(null);
    Promise.resolve()
      .then(() => $api.leave.getAllowanceDue({ page, limit: perPage }))
      .then((loaded) => {
        if (!isCurrent) return;
        setDue(loaded);
        setLoading(false);
      })
      .catch((error) => {
        if (!isCurrent) return;
        setFailed(HttpError.parse(error).message);
        setLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [page, perPage, version]);

  const decide = async (person: Row, decision: 'pay' | 'skip') => {
    const id = person.employee.id;
    setBusy(id);
    setRowError(undefined);
    try {
      await $api.leave.decideAllowance(id, decision, due?.year);
      toast.success(
        decision === 'pay'
          ? `Leave allowance for ${personName(person.employee)} is in pay`
          : `Leave allowance for ${personName(person.employee)} is skipped`,
      );
      setConfirming(null);
      setVersion((count) => count + 1);
    } catch (error) {
      setRowError({ id, error });
    } finally {
      setBusy(null);
    }
  };

  if (failed) {
    return (
      <TableMessage
        alert
        title="This list did not load"
        text={failed}
        action={
          <Button
            label="Try again"
            onClick={() => setVersion((count) => count + 1)}
          />
        }
      />
    );
  }

  const mayDecide = canChange && !!due?.canDecide;

  return (
    <div className="flex flex-col gap-4">
      {due && !due.canDecide && (
        <HrNotice>
          {`You can pay or skip leave allowance for ${due.year} from ${longDate(
            due.opensOn,
          )}. Nothing is paid by itself.`}
        </HrNotice>
      )}
      {due && !loading && due.people.length === 0 && (
        <TableMessage
          title="Nobody is waiting"
          text={`Everyone on annual leave has had leave allowance for ${due.year}, or it is already in pay.`}
        />
      )}
      {(loading || !!due?.people.length) && (
        <TableLayout>
          <TableV2 aria-busy={loading}>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Year worked</th>
                <th>Amount before tax</th>
                <th>Status</th>
                {mayDecide && (
                  <th className="onboarding-table__action">
                    <span className="sr-only">Pay or skip</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading && <SkeletonRows rows={4} columns={mayDecide ? 5 : 4} />}
              {!loading &&
                due?.people.map((person) => {
                  const id = person.employee.id;
                  const name = personName(person.employee);
                  const asking = confirming === id;

                  return (
                    <tr key={id}>
                      <td>{name}</td>
                      <td>{monthsWords(person.months)}</td>
                      <td>
                        {person.amountKobo != null
                          ? money(person.amountKobo)
                          : '-'}
                        {person.problemText && (
                          <span className="onboarding-table__note">
                            {person.problemText}
                          </span>
                        )}
                      </td>
                      <td>{dueStateLabel(person)}</td>
                      {mayDecide && (
                        <td className="onboarding-table__action">
                          {asking ? (
                            <div className="leave__row-actions">
                              <span>
                                {person.amountKobo != null
                                  ? `Pay ${money(
                                      person.amountKobo,
                                    )} with the next open payroll?`
                                  : 'Pay it with the next open payroll?'}
                              </span>
                              <Button
                                label="Yes, pay it"
                                primary
                                showSpinner={busy === id}
                                disabled={!!busy}
                                onClick={() => decide(person, 'pay')}
                              />
                              <Button
                                label="Keep it"
                                disabled={!!busy}
                                onClick={() => setConfirming(null)}
                              />
                            </div>
                          ) : (
                            <div className="leave__row-actions">
                              <Button
                                label="Pay"
                                disabled={!!busy || person.amountKobo == null}
                                onClick={() => {
                                  setRowError(undefined);
                                  setConfirming(id);
                                }}
                              />
                              {person.state !== 'skipped' && (
                                <Button
                                  label="Skip"
                                  showSpinner={busy === id}
                                  disabled={!!busy}
                                  onClick={() => decide(person, 'skip')}
                                />
                              )}
                            </div>
                          )}
                          {rowError?.id === id && (
                            <FormError
                              error={rowError.error}
                              title="Not changed"
                            />
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
            </tbody>
          </TableV2>
        </TableLayout>
      )}
      {due && !loading && due.total > 0 && (
        <Pages
          page={page}
          perPage={perPage}
          total={due.total}
          noun="people"
          nounOne="person"
          onPage={setPage}
          onPerPage={(next) => {
            setPerPage(next);
            setPage(1);
          }}
        />
      )}
    </div>
  );
};
