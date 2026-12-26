import type { NextPage } from 'next';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { OnboardingOwner } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { ChecklistOverview } from '@/components/Checklists/checklist-overview.component';

const load = () => $api.onboarding.getOverview();
const waitingWords = (owner: OnboardingOwner) =>
  owner === 'employee' ? 'New hire' : 'HR';

/** Who is joining, and which of their steps are late (M07-12). */
const OnboardingOverviewPage: NextPage = () => (
  <ChecklistOverview
    enabled={isFeatureOn('onboarding')}
    title="Onboarding"
    peopleLabel="New hires with steps to do"
    soonLabel="Starting in 30 days"
    path="/employees/onboarding"
    load={load}
    waitingWords={waitingWords}
  />
);

export default withAuth(OnboardingOverviewPage, ['Employee', 'read']);
