import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useContext } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { useHasHrBills } from 'src/helpers/hooks/use-hr-bills.hook';
import { useSuiteRequest } from 'src/helpers/hooks/use-suite-request.hook';
import {
  HR_BILLS_PATH,
  HrFeatureInfo,
  OpenModules,
  releasedHrFeatures,
} from 'src/helpers/hr-modules';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrFeaturesForm } from '@/components/HrModule/hr-features-form.component';
import { RequestWholeSuite } from '@/components/HrModule/request-hr-suite.component';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';

const CLAIMS_SOON = {
  title: 'Reimbursements',
  description:
    'Your employees claim back what they spent for work, with the receipt.',
};

const HrSuite = () => {
  const open = useContext(OpenModules);
  const suite = useSuiteRequest();
  const hasBills = useHasHrBills();
  const released = releasedHrFeatures();
  const isOpen = ({ key }: HrFeatureInfo) => open === null || !!open?.[key];

  if (open === undefined) return null;

  return (
    <PageFrame
      title="HR Suite"
      note="Look after your people in the same place you pay them."
      action={
        hasBills && (
          <Link href={HR_BILLS_PATH}>
            <a className="onboarding-link">See your bills</a>
          </Link>
        )
      }
    >
      <div className="onboarding__stack">
        {suite.isAllOrNothing && !released.every(isOpen) && (
          <OnboardingCard
            title={
              released.some(isOpen)
                ? 'Get the rest of the HR Suite'
                : 'Get the HR Suite'
            }
            note="Tell us you want it. We will switch it on for your company and email you. Your employees see the new features then too."
          >
            <RequestWholeSuite suite={suite} />
          </OnboardingCard>
        )}
        <HrFeaturesForm
          features={released}
          isOpen={isOpen}
          suite={suite}
          comingSoon={
            released.some(({ key }) => key === 'claims')
              ? undefined
              : CLAIMS_SOON
          }
        />
      </div>
    </PageFrame>
  );
};

/** What is in the HR Suite, what this company has, and how to get the rest. */
const HrSuitePage: NextPage = () => {
  const open = useContext(OpenModules);

  return (
    <DashboardLayout pageTitle="HR Suite" loading={open === undefined}>
      <Head>
        <title>HR Suite</title>
      </Head>
      {releasedHrFeatures().length ? <HrSuite /> : <FeatureOff />}
    </DashboardLayout>
  );
};

export default withAuth(HrSuitePage, ['Employee', 'read']);
