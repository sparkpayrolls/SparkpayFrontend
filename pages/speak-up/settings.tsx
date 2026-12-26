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
    <DashboardLayout pageTitle="Speak up settings">
      <Head>
        <title>Speak up settings</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && !isOwner && (
        <TableEmptyState text="Only the account owner can change these settings." />
      )}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not load the settings." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && isOwner && settings && (
        <div className="ask-hr">
          <Link href="/speak-up">
            <a className="ask-hr__link">Back to reports</a>
          </Link>
          <form className="ask-hr__card ask-hr__form" onSubmit={onSubmit}>
            <label className="ask-hr__field">
              Independent contact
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
            <p>
              An employee can send a report about HR or a leader to this person
              only. You will not see it, and employees are shown the name.
            </p>
            <p>
              Choose someone outside HR, such as a board member, whose role lets
              them change employees and who does not handle grievances. If you
              change this later, reports they already have stay with them.
            </p>
            <p>
              You and the people who handle grievances get every other report.
              Choose those people in Ask HR settings.
            </p>
            <FormError error={failure} title="Settings not saved" />
            <Button
              label="Save"
              type="submit"
              primary
              showSpinner={saving}
              disabled={saving}
            />
          </form>
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(SpeakUpSettingsPage, ['Employee', 'read']);
