import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { Group, StaffFeature } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  featureTitle,
  StaffFeatureCard,
} from '@/components/HrModule/staff-feature.component';
import { PageFrame } from '@/components/Onboarding/onboarding-frame.component';

/** The employer chooses who sees each HR feature in the employee app (L-05). */
const EmployeesSeePage: NextPage = () => {
  const enabled = isFeatureOn('staffView');
  const administrator = useAppSelector((state) => state.administrator);
  const companyId = administrator?.company?.id;
  const canChange = Util.canActivate([['Employee', 'write']], administrator);
  const [features, setFeatures] = useState<StaffFeature[] | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [open, all] = await Promise.all([
        $api.staffView.getFeatures(),
        $api.employee.getEmployeeGroups({ all: true }),
      ]);
      setGroups(all.data.filter(({ status }) => status !== 'disabled'));
      setFeatures(open);
    } catch (error) {
      setFailed(true);
      notifyError(error, 'What employees see not loaded');
    }
  }, []);

  useEffect(() => {
    // another organisation's choices must not stay on the screen
    setFeatures(null);
    if (enabled && companyId) load();
  }, [enabled, companyId, load]);

  const onSaved = (saved: StaffFeature) => {
    setFeatures((shown) =>
      (shown ?? []).map((one) => (one.feature === saved.feature ? saved : one)),
    );
    toast.success(`${featureTitle(saved.feature)} saved`);
  };

  return (
    <DashboardLayout pageTitle="What employees see">
      <Head>
        <title>What employees see</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <PageFrame
          title="What employees see"
          note="Choose who sees each part of the employee app. You keep seeing everything here, and requests already sent stay with you. Payslips, profile, notifications and log out always show."
        >
          {failed && (
            <>
              <TableEmptyState text="We could not load this page." />
              <Button label="Try again" onClick={load} />
            </>
          )}
          {!features && !failed && <p role="status">Loading</p>}
          {features && !features.length && (
            <TableEmptyState text="No HR feature is switched on for your organisation yet." />
          )}
          {features && features.length > 0 && (
            <div className="onboarding__stack">
              {features.map((feature) => (
                <StaffFeatureCard
                  key={`${companyId}-${feature.feature}`}
                  saved={feature}
                  groups={groups}
                  canChange={canChange}
                  onSaved={onSaved}
                />
              ))}
            </div>
          )}
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(EmployeesSeePage, ['Employee', 'read']);
