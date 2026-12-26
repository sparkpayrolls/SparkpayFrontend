import type { NextPage } from 'next';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { ExitTask } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { ChecklistOverview } from '@/components/Checklists/checklist-overview.component';
import { EXIT_TABS } from '@/components/Exits/exit.helpers';

const OWNERS = {
  leaver: 'the person leaving',
  manager: 'line manager',
  administrator: 'administrator',
};
const load = () => $api.exit.getOverview();
const waitingWords = ({ kind, name }: ExitTask['owner']) =>
  name ? `${name}, ${OWNERS[kind]}` : OWNERS[kind];

/** Who is leaving, and which of their steps are late (M07-12). */
const ExitOverviewPage: NextPage = () => (
  <ChecklistOverview
    enabled={isFeatureOn('exits')}
    title="Leaving"
    tabs={EXIT_TABS}
    peopleLabel="Leavers with steps to do"
    soonLabel="Leaving in 30 days"
    path="/employees/exits"
    load={load}
    waitingWords={waitingWords}
  />
);

export default withAuth(ExitOverviewPage, ['Employee', 'read']);
