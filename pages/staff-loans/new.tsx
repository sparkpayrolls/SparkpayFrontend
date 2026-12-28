import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useRef, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { StaffLoan, StaffLoanTerms } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { EmployeeSelect } from '@/components/EmploymentProfile/employee-select.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { InputV2 } from '@/components/Input/Input.component';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { LoanForm } from '@/components/StaffLoans/loan-form.component';
import { LoanSigningNotice } from '@/components/StaffLoans/loan-signing-notice.component';
import { useLoanTerms } from '@/components/StaffLoans/loan-terms-fields.component';
import { LoanWalletNotice } from '@/components/StaffLoans/loan-wallet-cost.component';

const NewLoanForm = () => {
  const router = useRouter();
  const { read, fields, principalKobo } = useLoanTerms();
  const [employeeId, setEmployeeId] = useState('');
  const [who, setWho] = useState('');
  const [reason, setReason] = useState('');
  const terms = useRef<StaffLoanTerms | null>(null);
  const made = useRef<StaffLoan | null>(null);

  return (
    <LoanForm
      submit="Create loan"
      failed="Loan not created"
      check={() => {
        terms.current = read();
        setWho(employeeId ? '' : 'Choose the employee.');

        return !!employeeId && !!terms.current;
      }}
      send={async () => {
        made.current = await $api.staffLoan.createLoan({
          ...(terms.current as StaffLoanTerms),
          employeeId,
          reason: reason.trim() || undefined,
        });
      }}
      onDone={() => {
        toast.success('Loan created');
        router.push(`/staff-loans/${made.current?.id}`);
      }}
    >
      <EmployeeSelect
        label="Employee"
        value={employeeId}
        error={who}
        onChange={setEmployeeId}
      />
      {fields}
      <LoanWalletNotice principalKobo={principalKobo} />
      <InputV2
        label="Reason (optional)"
        id="new_loan_reason"
        labelFor="new_loan_reason"
        maxLength={300}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
    </LoanForm>
  );
};

/** A loan that HR starts, without the employee asking first. */
const NewStaffLoanPage: NextPage = () => (
  <DashboardLayout pageTitle="New staff loan">
    <Head>
      <title>New staff loan</title>
    </Head>
    {isFeatureOn('staffLoans') ? (
      <PageFrame
        back={{ href: '/staff-loans', label: 'Staff Loans' }}
        title="New staff loan"
        note="The employee signs before anything is paid or taken from their salary."
      >
        <LoanSigningNotice />
        <OnboardingCard title="The loan">
          <NewLoanForm />
        </OnboardingCard>
      </PageFrame>
    ) : (
      <FeatureOff />
    )}
  </DashboardLayout>
);

export default withAuth(NewStaffLoanPage, ['Payroll', 'write']);
