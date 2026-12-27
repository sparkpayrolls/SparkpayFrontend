import Head from 'next/head';
import type { NextPage } from 'next';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { toDecimal } from '@/components/Claims/claim.helpers';
import { HolidaysCard } from '@/components/Claims/holidays-card.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ClaimsFrame, HrNotice } from '@/components/HrPage/hr-page.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';

/** As many hours as the longest month has. The server holds the same number. */
const HOURS_MAX = 744;

/** The monthly hours and the public holidays claim rates go by (M03-01). */
const ClaimSettingsPage: NextPage = () => {
  const enabled = isFeatureOn('claims');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  const canSeeCompany = Util.canActivate([['Company', 'read']], administrator);
  const canEditCompany = Util.canActivate(
    [['Company', 'write']],
    administrator,
  );
  // null while it loads
  const [hours, setHours] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { monthlyHours } = await $api.claims.getSettings();
      setHours(monthlyHours === null ? '' : String(monthlyHours));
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
    const monthlyHours = toDecimal(hours ?? '');
    setFailure(null);
    if (!monthlyHours || monthlyHours < 1 || monthlyHours > HOURS_MAX) {
      setProblem(`Enter a number from 1 to ${HOURS_MAX}, such as 160.`);
      return;
    }
    setProblem('');
    setSaving(true);
    try {
      await $api.claims.saveSettings({ monthlyHours });
      toast.success('Settings saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Claims">
      <Head>
        <title>Claims settings</title>
      </Head>
      {(!enabled || switchedOff) && <FeatureOff />}
      {enabled && !switchedOff && (
        <ClaimsFrame tab="settings">
          {failed && (
            <>
              <TableEmptyState text="We could not load the settings." />
              <Button label="Try again" onClick={load} />
            </>
          )}
          {hours !== null && (
            <>
              {!canEdit && (
                <HrNotice>
                  You can see these settings but not change them.
                </HrNotice>
              )}
              <div className="onboarding__halves">
                <OnboardingCard
                  title="Monthly hours"
                  note="Someone's hourly rate is their monthly basic pay divided by this. With 160 hours, a basic pay of ₦300,000 is ₦1,875 an hour."
                >
                  <form className="onboarding-fields" onSubmit={onSubmit}>
                    <div>
                      <label className="ask-hr__field">
                        Hours your employees work in a month
                        <input
                          inputMode="decimal"
                          value={hours}
                          disabled={!canEdit}
                          aria-invalid={!!problem}
                          aria-describedby="claim_hours_problem"
                          onChange={(e) => setHours(e.target.value)}
                        />
                      </label>
                      <p
                        id="claim_hours_problem"
                        className="onboarding-problem"
                      >
                        {problem}
                      </p>
                    </div>
                    <p className="hr-hint">
                      A change applies to new claims. Claims already sent keep
                      their amount.
                    </p>
                    <FormError error={failure} title="Settings not saved" />
                    {canEdit && (
                      <Button
                        label="Save"
                        type="submit"
                        primary
                        showSpinner={saving}
                        disabled={saving}
                      />
                    )}
                  </form>
                </OnboardingCard>
                {canSeeCompany && <HolidaysCard canEdit={canEditCompany} />}
              </div>
            </>
          )}
        </ClaimsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ClaimSettingsPage, ['Employee', 'read']);
