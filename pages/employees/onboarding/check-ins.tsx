import Head from 'next/head';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  checkSettings,
  isWrongDayText,
  SettingsDraft,
  toSettings,
  toSettingsDraft,
} from '@/components/Onboarding/check-ins.helpers';
import { ListEditor } from '@/components/Onboarding/list-editor.component';
import {
  OnboardingCard,
  OnboardingFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';

/** When a company checks in with new hires, and what it asks (M07-07). */
const CheckInSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [problems, setProblems] = useState<ReturnType<typeof checkSettings>>(
    {},
  );
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setDraft(toSettingsDraft(await $api.onboarding.getCheckInSettings()));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Check-in settings not loaded');
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const set = (change: Partial<SettingsDraft>) => {
    setProblems({});
    setDraft((now) => now && { ...now, ...change });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const settings = toSettings(draft);
    const found = checkSettings(settings);
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const saved = await $api.onboarding.saveCheckInSettings(settings);
      setDraft(toSettingsDraft(saved));
      toast.success('Check-ins saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Check-ins">
      <Head>
        <title>Check-ins</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show these settings." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && draft && (
        <OnboardingFrame
          back={{ href: '/employees', label: 'Employees' }}
          title="Onboarding"
          tab="check-ins"
        >
          <form className="onboarding__stack" onSubmit={save} noValidate>
            <fieldset disabled={!canWrite} className="onboarding__stack">
              <OnboardingCard
                title="When to check in"
                note="Days after the start date. We remind anyone who has not answered."
              >
                <ListEditor
                  name="Check-in day"
                  prefix="Day"
                  isInline
                  values={draft.days}
                  max={6}
                  addLabel="Add a day"
                  error={problems.days}
                  isWrong={isWrongDayText}
                  inputProps={{ inputMode: 'numeric', maxLength: 3 }}
                  onChange={(days) => set({ days })}
                />
                {draft.days.length === 0 && (
                  <p className="onboarding-card__empty">
                    No days, so no check-ins are sent.
                  </p>
                )}
              </OnboardingCard>
              <div className="onboarding__halves">
                <OnboardingCard
                  title="Ask the new hire"
                  note="Seen by their manager and HR"
                >
                  <ListEditor
                    name="New hire question"
                    values={draft.employeeQuestions}
                    max={5}
                    addLabel="Add a question"
                    error={problems.employeeQuestions}
                    inputProps={{ maxLength: 200 }}
                    onChange={(employeeQuestions) => set({ employeeQuestions })}
                  />
                </OnboardingCard>
                <OnboardingCard title="Ask the manager" note="Seen by HR only">
                  <ListEditor
                    name="Manager question"
                    values={draft.managerQuestions}
                    max={5}
                    addLabel="Add a question"
                    error={problems.managerQuestions}
                    inputProps={{ maxLength: 200 }}
                    onChange={(managerQuestions) => set({ managerQuestions })}
                  />
                </OnboardingCard>
              </div>
            </fieldset>
            <FormError error={failure} title="Check-ins not saved" />
            {canWrite && (
              <div className="onboarding__actions">
                <Button
                  label="Save check-ins"
                  type="submit"
                  primary
                  showSpinner={busy}
                  disabled={busy}
                />
                <p>Check-ins already sent keep their questions.</p>
              </div>
            )}
          </form>
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(CheckInSettingsPage, ['Employee', 'read']);
