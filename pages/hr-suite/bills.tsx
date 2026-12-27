import Head from 'next/head';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { HrBill } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { releasedHrModules } from 'src/helpers/hr-modules';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrBillCard } from '@/components/HrModule/hr-bill.component';
import { PageFrame } from '@/components/Onboarding/onboarding-frame.component';

/** What the company owes, and has paid, for HR (B-03). */
const HrBillsPage: NextPage = () => {
  const enabled = releasedHrModules().length > 0;
  const companyId = useAppSelector((state) => state.administrator?.company?.id);
  const [bills, setBills] = useState<HrBill[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let current = true;
    // another organisation's bills must not stay on the screen
    setBills(null);
    setFailed(false);
    $api.hrModules
      .getBills()
      .then((found) => current && setBills(found))
      .catch((error) => {
        if (!current) return;
        if (HttpError.parse(error).status === 404) {
          // a server that makes no bills yet
          setBills([]);
          return;
        }
        setFailed(true);
        notifyError(error, 'Bills not loaded');
      });

    return () => {
      current = false;
    };
  }, [enabled, companyId, attempt]);

  return (
    <DashboardLayout pageTitle="HR bills">
      <Head>
        <title>HR bills</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <PageFrame
          title="HR bills"
          note="One bill a month for the HR features you have."
        >
          {!bills && !failed && <p role="status">Loading</p>}
          {failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load your bills." />
              <Button
                label="Try again"
                onClick={() => setAttempt((count) => count + 1)}
              />
            </div>
          )}
          {bills && !bills.length && <TableEmptyState text="No bills yet" />}
          {bills && bills.length > 0 && (
            <div className="onboarding__stack">
              {bills.map((bill) => (
                <HrBillCard key={bill.id} bill={bill} />
              ))}
            </div>
          )}
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(HrBillsPage, ['Payroll', 'read']);
