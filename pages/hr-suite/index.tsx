import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useContext } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { OpenModules, releasedHrModules } from 'src/helpers/hr-modules';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { RequestHrSuite } from '@/components/HrModule/request-hr-suite.component';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';

/** What is in the HR Suite, what this company has, and how to get the rest. */
const HrSuitePage: NextPage = () => {
  const open = useContext(OpenModules);
  const released = releasedHrModules();
  const isOpen = ({ key }: (typeof released)[number]) =>
    open === null || !!open?.[key];

  return (
    <DashboardLayout pageTitle="HR Suite" loading={open === undefined}>
      <Head>
        <title>HR Suite</title>
      </Head>
      {released.length === 0 && <FeatureOff />}
      {released.length > 0 && open !== undefined && (
        <PageFrame
          title="HR Suite"
          note="Look after your people in the same place you pay them."
        >
          <div className="onboarding__stack">
            {!released.every(isOpen) && (
              <OnboardingCard
                title={
                  released.some(isOpen)
                    ? 'Get the rest of the HR Suite'
                    : 'Get the HR Suite'
                }
                note="Tell us you want it. We will switch it on for your company and email you. Your employees see the new features then too."
              >
                <RequestHrSuite />
              </OnboardingCard>
            )}
            <ul className="hr-suite__list">
              {released.map((hrModule) => (
                <li key={hrModule.href}>
                  <h2>{hrModule.title}</h2>
                  <p>{hrModule.description}</p>
                  {isOpen(hrModule) ? (
                    <Link href={hrModule.href}>
                      <a
                        className="onboarding-link"
                        aria-label={`Open ${hrModule.title}`}
                      >
                        Open
                      </a>
                    </Link>
                  ) : (
                    <span className="hr-suite__state">Not switched on</span>
                  )}
                </li>
              ))}
              {!released.some(({ key }) => key === 'claims') && (
                <li>
                  <h2>Reimbursements</h2>
                  <p>
                    Your employees claim back what they spent for work, with the
                    receipt.
                  </p>
                  <span className="hr-suite__state">Coming soon</span>
                </li>
              )}
            </ul>
          </div>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(HrSuitePage, ['Employee', 'read']);
