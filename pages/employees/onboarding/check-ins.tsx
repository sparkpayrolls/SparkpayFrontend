import Head from 'next/head';
import Link from 'next/link';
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
import { InputV2, TextArea } from '@/components/Input/Input.component';
import {
  checkSettings,
  SettingsDraft,
  toSettings,
  toSettingsDraft,
} from '@/components/Onboarding/check-ins.helpers';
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
        <form className="hr-document-form" onSubmit={save} noValidate>
          <Link href="/employees/onboarding">
            <a>Back to onboarding</a>
          </Link>
          <p>
            New hires and their line managers each answer a few questions on
            these days. We remind anyone who has not answered.
          </p>
          <fieldset disabled={!canWrite} className="hr-document-form">
            <InputV2
              label="Days after the start date"
              id="check_in_days"
              labelFor="check_in_days"
              placeholder="30, 60, 90"
              value={draft.days}
              error={problems.days}
              helper="Separate them with commas. Leave this empty to stop check-ins."
              onChange={(e) => set({ days: e.target.value })}
            />
            <TextArea
              label="Questions for the new hire"
              id="employee_questions"
              labelFor="employee_questions"
              rows={5}
              value={draft.employeeQuestions}
              error={problems.employeeQuestions}
              helper="One on each line, up to 5. Their manager and HR see the answers."
              onChange={(e) => set({ employeeQuestions: e.target.value })}
            />
            <TextArea
              label="Questions for the manager"
              id="manager_questions"
              labelFor="manager_questions"
              rows={5}
              value={draft.managerQuestions}
              error={problems.managerQuestions}
              helper="One on each line, up to 5. Only HR sees the answers."
              onChange={(e) => set({ managerQuestions: e.target.value })}
            />
          </fieldset>
          <p className="text__text-sm">
            Check-ins already sent keep their questions.
          </p>
          <FormError error={failure} title="Check-ins not saved" />
          {canWrite && (
            <div className="hr-document__actions">
              <Button
                label="Save check-ins"
                type="submit"
                primary
                showSpinner={busy}
                disabled={busy}
              />
            </div>
          )}
        </form>
      )}
    </DashboardLayout>
  );
};

export default withAuth(CheckInSettingsPage, ['Employee', 'read']);
