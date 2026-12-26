import Head from 'next/head';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import { AskHrFrame } from '@/components/HrPage/hr-page.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { TicketSettings } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { useAppSelector } from 'src/redux/hooks';
import { administratorName } from '@/components/AskHr/ask-hr.helpers';
import { useAdministrators } from '@/components/AskHr/use-administrators';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { FormError } from '@/components/Shared/form-error.component';

const DAYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const AskHrSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('askHr');
  const isOwner = !!useAppSelector((state) => state.administrator)?.isRoot;
  const administrators = useAdministrators(enabled && isOwner);
  const [settings, setSettings] = useState<TicketSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSettings(await $api.ticket.getSettings());
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Settings not loaded');
    }
  }, []);

  useEffect(() => {
    if (enabled && isOwner) load();
  }, [enabled, isOwner, load]);

  const toggle = (id: string) =>
    setSettings(
      (now) =>
        now && {
          ...now,
          grievanceHandlers: now.grievanceHandlers.includes(id)
            ? now.grievanceHandlers.filter((handler) => handler !== id)
            : [...now.grievanceHandlers, id],
        },
    );

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setFailure(null);
    setSaving(true);
    try {
      setSettings(await $api.ticket.saveSettings(settings));
      toast.success('Settings saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  // the owner always sees grievances, so there is nothing to choose for them
  const others = administrators.filter(({ isRoot }) => !isRoot);

  return (
    <DashboardLayout pageTitle="Ask HR">
      <Head>
        <title>Ask HR settings</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && !isOwner && (
        <TableEmptyState text="Only the account owner can change these settings." />
      )}
      {enabled && isOwner && (
        <AskHrFrame tab="settings" isOwner>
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
                  title="Reply target"
                  note="Employees see this date. A change applies to new requests only."
                >
                  <div className="onboarding-fields">
                    <label className="ask-hr__field">
                      Reply to a new request within
                      <select
                        value={settings.responseDays}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            responseDays: Number(e.target.value),
                          })
                        }
                      >
                        {DAYS.map((days) => (
                          <option key={days} value={days}>
                            {days === 1
                              ? '1 working day'
                              : `${days} working days`}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </OnboardingCard>
                <OnboardingCard
                  title="Who else can see grievances"
                  note="You always can. Choose people whose role lets them change employees."
                >
                  <fieldset className="hr-choices">
                    {others.map((person) => (
                      <label key={person.id} className="hr-choice">
                        <input
                          type="checkbox"
                          checked={settings.grievanceHandlers.includes(
                            person.id,
                          )}
                          onChange={() => toggle(person.id)}
                        />
                        {administratorName(person)}
                      </label>
                    ))}
                    {others.length === 0 && (
                      <p>There are no other administrators yet.</p>
                    )}
                  </fieldset>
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
        </AskHrFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(AskHrSettingsPage, ['Employee', 'read']);
