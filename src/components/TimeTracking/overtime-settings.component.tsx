import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { OvertimeSettings } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { Dropdown, Switch } from '../Controls';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import {
  DAY_KINDS,
  normalHoursProblem,
  NOT_CLAIMED,
  typeOptions,
} from './overtime.helpers';

/**
 * M05-11: extra hours become overtime claims. Its own card and its own save,
 * as it is its own setting. Hidden while the server's switch is off.
 */
export const OvertimeSettingsCard = ({ canEdit }: { canEdit: boolean }) => {
  const [settings, setSettings] = useState<OvertimeSettings | null>(null);
  const [hours, setHours] = useState('8');
  const [off, setOff] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const [problem, setProblem] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const show = (loaded: OvertimeSettings) => {
    setSettings(loaded);
    setHours(String(loaded.normalHours));
  };

  const load = useCallback(async () => {
    setFailed(null);
    try {
      show(await $api.timeTracking.getOvertimeSettings());
    } catch (thrown) {
      if (HttpError.parse(thrown).status === 404) {
        // not available for this company: nothing to show
        setOff(true);
        return;
      }
      setFailed(thrown);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (off) return null;

  const change = (changes: Partial<OvertimeSettings>) =>
    setSettings((now) => now && { ...now, ...changes });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setError(null);
    const found = settings.enabled ? normalHoursProblem(hours) : undefined;
    setProblem(found);
    if (found) return;
    setSaving(true);
    try {
      show(
        await $api.timeTracking.saveOvertimeSettings({
          ...settings,
          normalHours: Number(hours.trim()) || settings.normalHours,
        }),
      );
      toast.success('Overtime saved');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingCard
      title="Extra hours become overtime"
      note="When a manager approves a week, its extra hours are claimed with the overtime type for that kind of day. Breaks never count."
    >
      {failed ? (
        <div className="flex flex-col gap-2">
          <FormError error={failed} title="Overtime not loaded" />
          <Button label="Try again" onClick={load} />
        </div>
      ) : !settings ? (
        <p role="status">Loading overtime</p>
      ) : (
        <form onSubmit={save} className="onboarding-fields">
          <div className="leave-toggle__row">
            <div>
              <p className="leave-toggle__label">
                Turn extra hours into overtime
              </p>
              <p className="hr-hint">
                On a working day, the time above the normal hours. On a rest
                day or a public holiday, all the time worked. Each day is
                rounded down to a quarter of an hour.
              </p>
            </div>
            <Switch
              checked={settings.enabled}
              label="Turn extra hours into overtime"
              disabled={!canEdit}
              onChange={(on) => change({ enabled: on })}
            />
          </div>
          {settings.enabled && (
            <>
              <label className="ask-hr__field">
                Normal hours in a day
                <span className="hr-hint">
                  In quarters of an hour, such as 8 or 7.5.
                </span>
                <input
                  className="hr-text"
                  name="normalHours"
                  inputMode="decimal"
                  value={hours}
                  disabled={!canEdit}
                  aria-invalid={!!problem}
                  aria-describedby={problem ? 'overtime-hours' : undefined}
                  onChange={(event) => {
                    setHours(event.target.value);
                    setProblem(undefined);
                  }}
                />
                {problem && (
                  <span id="overtime-hours" className="text__danger">
                    {problem}
                  </span>
                )}
              </label>
              {settings.claimTypes.length === 0 && (
                <p className="hr-hint">
                  There is no active hourly claim type yet.{' '}
                  <Link href="/claims/types">
                    <a className="onboarding-link">Add one in Claims</a>
                  </Link>
                </p>
              )}
              {DAY_KINDS.map(({ kind, field, label }) => (
                <div key={kind} className="ask-hr__field">
                  <Dropdown
                    label={`Overtime type for ${label.toLowerCase()}`}
                    size="form"
                    value={settings[field] || ''}
                    options={typeOptions(settings.claimTypes, kind)}
                    disabled={!canEdit}
                    onChange={(next) => change({ [field]: next || null })}
                    hint={settings[field] ? undefined : NOT_CLAIMED}
                  />
                </div>
              ))}
            </>
          )}
          <FormError error={error} title="Overtime not saved" />
          {canEdit && (
            <div className="onboarding__actions">
              <Button
                label="Save overtime"
                type="submit"
                primary
                showSpinner={saving}
                disabled={saving}
              />
            </div>
          )}
        </form>
      )}
    </OnboardingCard>
  );
};
