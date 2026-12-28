import Head from 'next/head';
import type { NextPage } from 'next';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { isFeatureOn } from 'src/helpers/features';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { PageFrame } from '@/components/Onboarding/onboarding-frame.component';
import { ImportLoanFile } from '@/components/StaffLoans/import-loan-file.component';
import { ImportLoanForm } from '@/components/StaffLoans/import-loan-form.component';
import { LoanSigningNotice } from '@/components/StaffLoans/loan-signing-notice.component';

/** Loans that started before SparkPay, from a file or one at a time. */
const ImportStaffLoansPage: NextPage = () => (
  <DashboardLayout pageTitle="Bring in existing loans">
    <Head>
      <title>Bring in existing loans</title>
    </Head>
    {isFeatureOn('staffLoans') ? (
      <PageFrame
        back={{ href: '/staff-loans', label: 'Staff Loans' }}
        title="Bring in existing loans"
        note="Each employee signs before anything is taken from their salary."
      >
        <LoanSigningNotice isOlder />
        <div className="onboarding__stack">
          <ImportLoanFile />
          <ImportLoanForm />
        </div>
      </PageFrame>
    ) : (
      <FeatureOff />
    )}
  </DashboardLayout>
);

export default withAuth(ImportStaffLoansPage, ['Payroll', 'write']);
