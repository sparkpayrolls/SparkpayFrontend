import Head from 'next/head';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { TimeMode, TimeSettings } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  HrNotice,
  TimeTrackingFrame,
} from '@/components/HrPage/hr-page.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';
import { TagEditor } from '@/components/TimeTracking/tag-editor.component';
import { OvertimeSettingsCard } from '@/components/TimeTracking/overtime-settings.component';
import { Dropdown } from '@/components/Controls';

const HOURS = Array.from({ length: 24 }, (_, index) => index + 1);
const MODES: { value: TimeMode; label: string }[] = [
  { value: 'both', label: 'Site clock-in and time tracker' },
  { value: 'clock_in', label: 'Site clock-in only' },
  { value: 'tracker', label: 'Time tracker only' },
];

const TimeTrackingSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('timeTracking');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  const [settings, setSettings] = useState<TimeSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSettings(await $api.timeTracking.getSettings());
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

  const change = (changes: Partial<TimeSettings>) =>
    setSettings((now) => now && { ...now, ...changes });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setFailure(null);
    setSaving(true);
    const { groups, ...rest } = settings;
    try {
      setSettings(
        await $api.timeTracking.saveSettings({
          ...rest,
          groupModes: groups.map(({ id, mode }) => ({ group: id, mode })),
        }),
      );
      toast.success('Settings saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  const hours = (name: 'reminderHours' | 'stopHours', label: string) =>
    settings && (
      <div className="ask-hr__field">
        <Dropdown
          label={label}
          size="form"
          value={String(settings[name])}
          options={HOURS.map((count) => ({
            value: String(count),
            label: count === 1 ? '1 hour' : `${count} hours`,
          }))}
          onChange={(next) => change({ [name]: Number(next) })}
        />
      </div>
    );

  return (
    <DashboardLayout pageTitle="Time Tracking settings">
      <Head>
        <title>Time Tracking settings</title>
      </Head>
      {(!enabled || switchedOff) && <FeatureOff />}
      {enabled && !switchedOff && (
        <TimeTrackingFrame tab="settings">
          {failed && (
            <>
              <TableEmptyState text="We could not load the settings." />
              <Button label="Try again" onClick={load} />
            </>
          )}
          {settings && (
            <form onSubmit={onSubmit}>
              {!canEdit && (
                <HrNotice>
                  You can see these settings but not change them.
                </HrNotice>
              )}
              <fieldset disabled={!canEdit} className="onboarding__stack">
                <legend className="sr-only">Time tracking settings</legend>
                <div className="onboarding__halves">
                  <OnboardingCard
                    title="Forgotten timers"
                    note="When we stop a timer, the employee is asked when they really finished."
                  >
                    <div className="onboarding-fields">
                      {hours('reminderHours', 'Remind someone after')}
                      {hours('stopHours', 'Stop the timer after')}
                    </div>
                  </OnboardingCard>
                  <OnboardingCard
                    title="What each piece of time needs"
                    note="Employees can start first and add these later."
                  >
                    <div className="hr-choices">
                      <label className="hr-choice">
                        <input
                          type="checkbox"
                          checked={settings.requireName}
                          onChange={() =>
                            change({ requireName: !settings.requireName })
                          }
                        />
                        A name
                      </label>
                      <label className="hr-choice">
                        <input
                          type="checkbox"
                          checked={settings.requireProject}
                          onChange={() =>
                            change({ requireProject: !settings.requireProject })
                          }
                        />
                        A project
                      </label>
                    </div>
                  </OnboardingCard>
                  <OnboardingCard
                    title="Tags"
                    note="Employees can add these to their time. Saved time keeps a tag you remove."
                  >
                    <TagEditor
                      tags={settings.tags}
                      onChange={(tags) => change({ tags })}
                    />
                  </OnboardingCard>
                  <OnboardingCard
                    title="What each group uses"
                    note="Someone in two groups can use the time tracker if either can."
                  >
                    <div className="onboarding-fields">
                      {settings.groups.map((group) => (
                        <div key={group.id} className="ask-hr__field">
                          <Dropdown
                            label={group.name}
                            size="form"
                            value={group.mode}
                            options={MODES.map(({ value, label }) => ({
                              value,
                              label,
                            }))}
                            onChange={(next) =>
                              change({
                                groups: settings.groups.map((other) =>
                                  other.id === group.id
                                    ? {
                                        ...other,
                                        mode: next as TimeMode,
                                      }
                                    : other,
                                ),
                              })
                            }
                          />
                        </div>
                      ))}
                      {settings.groups.length === 0 && (
                        <p className="hr-hint">
                          You have no employee groups yet, so everyone can use
                          the time tracker.
                        </p>
                      )}
                    </div>
                  </OnboardingCard>
                </div>
                <FormError error={failure} title="Settings not saved" />
                {canEdit && (
                  <div className="onboarding__actions">
                    <Button
                      label="Save"
                      type="submit"
                      primary
                      showSpinner={saving}
                      disabled={saving}
                    />
                  </div>
                )}
              </fieldset>
            </form>
          )}
          {settings && (
            <div className="onboarding__stack">
              <OvertimeSettingsCard canEdit={canEdit} />
            </div>
          )}
        </TimeTrackingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimeTrackingSettingsPage, ['Employee', 'read']);
