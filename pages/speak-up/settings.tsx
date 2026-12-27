import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { SpeakUpSettings } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { useAppSelector } from 'src/redux/hooks';
import { administratorName } from '@/components/AskHr/ask-hr.helpers';
import { Options } from '@/components/AskHr/options.component';
import { useAdministrators } from '@/components/AskHr/use-administrators';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { SpeakUpFrame } from '@/components/HrPage/hr-page.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';

const SpeakUpSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('speakUp');
  const isOwner = !!useAppSelector((state) => state.administrator)?.isRoot;
  const administrators = useAdministrators(enabled && isOwner);
  const [settings, setSettings] = useState<SpeakUpSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSettings(await $api.speakUp.getSettings());
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Settings not loaded');
    }
  }, []);

  useEffect(() => {
    if (enabled && isOwner) load();
  }, [enabled, isOwner, load]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setFailure(null);
    setSaving(true);
    try {
      setSettings(await $api.speakUp.saveSettings(settings));
      toast.success('Settings saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Speak Up settings">
      <Head>
        <title>Speak Up settings</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && !isOwner && (
        <TableEmptyState text="Only the account owner can change these settings." />
      )}
      {enabled && isOwner && (
        <SpeakUpFrame tab="settings" isOwner>
          {failed && (
            <>
              <TableEmptyState text="We could not load the settings." />
              <Button label="Try again" onClick={load} />
            </>
          )}
          {settings && (
            <form className="onboarding__stack" onSubmit={onSubmit}>
              <div className="onboarding__halves">
                <OnboardingCard
                  title="Independent contact"
                  note="For reports about HR or a leader. Only this person sees them, not you. Employees see the name."
                >
                  <div className="onboarding-fields">
                    <label className="ask-hr__field">
                      Who is it?
                      <select
                        value={settings.contact || ''}
                        onChange={(e) =>
                          setSettings({ contact: e.target.value || null })
                        }
                      >
                        <option value="">Nobody</option>
                        <Options
                          options={administrators
                            .filter(({ isRoot }) => !isRoot)
                            .map((person) => ({
                              value: person.id,
                              label: administratorName(person),
                            }))}
                        />
                      </select>
                    </label>
                    <p className="hr-hint">
                      Choose someone outside HR, such as a board member. Their
                      role must let them change employees, and they must not
                      handle grievances. Reports they already have stay with
                      them.
                    </p>
                  </div>
                </OnboardingCard>
                <OnboardingCard
                  title="Every other report"
                  note="Goes to you and the people who handle grievances."
                >
                  <Link href="/ask-hr/settings">
                    <a className="onboarding-link">
                      Choose who handles grievances
                    </a>
                  </Link>
                </OnboardingCard>
              </div>
              <FormError error={failure} title="Settings not saved" />
              <div className="onboarding__actions">
                <Button
                  label="Save"
                  type="submit"
                  primary
                  showSpinner={saving}
                  disabled={saving}
                />
              </div>
            </form>
          )}
        </SpeakUpFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(SpeakUpSettingsPage, ['Employee', 'read']);
