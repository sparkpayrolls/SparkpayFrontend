import Head from 'next/head';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { StaffLoanPolicy } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  HrNotice,
  StaffLoansFrame,
} from '@/components/HrPage/hr-page.component';
import { InputV2 } from '@/components/Input/Input.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';
import { toKobo } from '@/components/StaffLoans/staff-loan.helpers';

/** One third is the most the Labour Act allows, so only less is offered. */
const SHARES = [
  { value: '1/3', label: 'One third' },
  { value: '1/4', label: 'One quarter' },
  { value: '1/5', label: 'One fifth' },
  { value: '1/10', label: 'One tenth' },
];

const naira = (kobo: number | null) =>
  kobo === null ? '' : String(kobo / 100);

type Draft = {
  max: string;
  second: string;
  minMonths: string;
  maxMonths: string;
  service: string;
  share: string;
  oneOpen: boolean;
};

const toDraft = (policy: StaffLoanPolicy): Draft => ({
  max: naira(policy.maxPrincipalKobo),
  second: naira(policy.secondApproverAboveKobo),
  minMonths: String(policy.minTermMonths),
  maxMonths: String(policy.maxTermMonths),
  service: String(policy.minServiceMonths),
  share: `${policy.deductionLimit.numerator}/${policy.deductionLimit.denominator}`,
  oneOpen: policy.oneOpenLoanPerEmployee,
});

/** The rules to save, or what to fix. */
const readDraft = (draft: Draft) => {
  const problems: Record<string, string> = {};
  const amount = (name: 'max' | 'second') => {
    if (!draft[name].trim()) return null;
    const kobo = toKobo(draft[name]);
    if (kobo === null) problems[name] = 'Enter an amount, or leave it empty.';
    return kobo;
  };
  const months = (
    name: 'minMonths' | 'maxMonths' | 'service',
    least: number,
  ) => {
    const count = Number(draft[name]);
    if (!/^\d{1,3}$/.test(draft[name].trim()) || count < least || count > 120) {
      problems[name] = `Enter a number from ${least} to 120.`;
    }
    return count;
  };
  const [numerator, denominator] = draft.share.split('/').map(Number);
  const policy: StaffLoanPolicy = {
    maxPrincipalKobo: amount('max'),
    secondApproverAboveKobo: amount('second'),
    minTermMonths: months('minMonths', 1),
    maxTermMonths: months('maxMonths', 1),
    minServiceMonths: months('service', 0),
    deductionLimit: { numerator, denominator },
    oneOpenLoanPerEmployee: draft.oneOpen,
  };
  if (!problems.minMonths && policy.minTermMonths > policy.maxTermMonths) {
    problems.maxMonths = 'This is less than the fewest months.';
  }

  return { policy, problems };
};

const StaffLoanSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('staffLoans');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Payroll', 'write']], administrator);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setDraft(toDraft(await $api.staffLoan.getPolicy()));
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        setSwitchedOff(true);
        return;
      }
      setFailed(true);
      notifyError(error, 'Settings not loaded');
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const { policy, problems } = readDraft(draft);
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      setDraft(toDraft(await $api.staffLoan.savePolicy(policy)));
      toast.success('Settings saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  const box = (
    name: 'max' | 'second' | 'minMonths' | 'maxMonths' | 'service',
    label: string,
  ) =>
    draft && (
      <InputV2
        label={label}
        id={`policy_${name}`}
        labelFor={`policy_${name}`}
        inputMode="decimal"
        value={draft[name]}
        error={errors[name]}
        onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
      />
    );
  const shares =
    draft && !SHARES.some(({ value }) => value === draft.share)
      ? [...SHARES, { value: draft.share, label: draft.share }]
      : SHARES;

  return (
    <DashboardLayout pageTitle="Staff loan settings">
      <Head>
        <title>Staff loan settings</title>
      </Head>
      {(!enabled || switchedOff) && <FeatureOff />}
      {enabled && !switchedOff && (
        <StaffLoansFrame tab="settings">
          {failed && (
            <>
              <TableEmptyState text="We could not load the settings." />
              <Button label="Try again" onClick={load} />
            </>
          )}
          {draft && (
            <form onSubmit={onSubmit} noValidate>
              {!canEdit && (
                <HrNotice>
                  You can see these settings but not change them.
                </HrNotice>
              )}
              <fieldset disabled={!canEdit} className="onboarding__stack">
                <legend className="sr-only">Staff loan settings</legend>
                <div className="onboarding__halves">
                  <OnboardingCard
                    title="What people can ask for"
                    note="Loans that are already running do not change."
                  >
                    <div className="onboarding-fields">
                      {box('max', 'Largest loan (empty for no limit)')}
                      {box('minMonths', 'Fewest months to repay')}
                      {box('maxMonths', 'Most months to repay')}
                      {box('service', 'Months they must have worked here')}
                      <label className="hr-choice">
                        <input
                          type="checkbox"
                          checked={draft.oneOpen}
                          onChange={() =>
                            setDraft({ ...draft, oneOpen: !draft.oneOpen })
                          }
                        />
                        One open loan for each person
                      </label>
                    </div>
                  </OnboardingCard>
                  <OnboardingCard title="Your checks">
                    <div className="onboarding-fields">
                      <label className="ask-hr__field">
                        Most that can be taken from a month&apos;s pay
                        <select
                          value={draft.share}
                          onChange={(e) =>
                            setDraft({ ...draft, share: e.target.value })
                          }
                        >
                          {shares.map(({ value, label }) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {box(
                        'second',
                        'Two people approve loans above (empty for never)',
                      )}
                      <p>
                        A second approver needs Approvals switched on for your
                        company.
                      </p>
                    </div>
                  </OnboardingCard>
                </div>
                <FormError error={failure} title="Settings not saved" />
                {canEdit && (
                  <Button
                    label="Save settings"
                    type="submit"
                    primary
                    showSpinner={saving}
                    disabled={saving}
                  />
                )}
              </fieldset>
            </form>
          )}
        </StaffLoansFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(StaffLoanSettingsPage, ['Payroll', 'read']);
