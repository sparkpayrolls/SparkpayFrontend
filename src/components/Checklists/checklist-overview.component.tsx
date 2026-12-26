import Head from 'next/head';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/dashboard-layout/DashBoardLayout';
import { HttpError } from 'src/api/repo/http.error';
import { ChecklistOverview as Overview } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';
import { FeatureOff } from '../EmploymentProfile/feature-off.component';
import { fullDay } from '../Onboarding/onboarding.helpers';
import {
  OnboardingCard,
  OnboardingFrame,
} from '../Onboarding/onboarding-frame.component';
import { TableV2 } from '../Table/Table.component';

type IChecklistOverview<Waiting> = {
  enabled: boolean;
  /** 'Onboarding' or 'Leaving' */
  title: string;
  tabs?: { key: string; label: string; href: string }[];
  /** What the first two figures count. */
  peopleLabel: string;
  soonLabel: string;
  /** '/employees/exits', where each checklist opens */
  path: string;
  load(): Promise<Overview<Waiting>>;
  // eslint-disable-next-line no-unused-vars
  waitingWords(waitingFor: Waiting): string;
};

/** How many people, and which steps are late: the same page for both. */
export const ChecklistOverview = <Waiting,>({
  enabled,
  title,
  tabs,
  peopleLabel,
  soonLabel,
  path,
  load,
  waitingWords,
}: IChecklistOverview<Waiting>) => {
  const [overview, setOverview] = useState<Overview<Waiting> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );

  const refresh = useCallback(async () => {
    setStatus('loading');
    try {
      setOverview(await load());
      setStatus('ready');
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setStatus('off');
        return;
      }
      setStatus('failed');
      notifyError(error, 'Overview not loaded');
    }
  }, [load]);

  useEffect(() => {
    if (enabled) refresh();
  }, [enabled, refresh]);

  return (
    <DashboardLayout pageTitle={title}>
      <Head>
        <title>{`${title} overview`}</title>
      </Head>
      {!enabled || status === 'off' ? (
        <FeatureOff />
      ) : (
        <OnboardingFrame
          back={{ href: '/employees', label: 'Employees' }}
          title={title}
          tab="overview"
          tabs={tabs}
          tabsLabel={title}
        >
          {status === 'loading' && <p role="status">Loading</p>}
          {status === 'failed' && (
            <Button label="Try again" onClick={refresh} />
          )}
          {status === 'ready' && overview && (
            <div className="onboarding__stack">
              <dl className="checklist-figures">
                {[
                  [peopleLabel, overview.people],
                  [soonLabel, overview.soon],
                  ['People with late steps', overview.latePeople],
                  ['Late steps', overview.lateSteps],
                ].map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <OnboardingCard
                title="Late steps"
                note={
                  overview.lateSteps > overview.late.length
                    ? `The ${overview.late.length} oldest of ${overview.lateSteps}`
                    : undefined
                }
              >
                {overview.late.length === 0 ? (
                  <p className="onboarding-card__empty">Nothing is late.</p>
                ) : (
                  <div className="checklist-late">
                    <TableV2>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Due</th>
                          <th>Waiting for</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.late.map((step, index) => (
                          // one checklist can hold two steps with the same words
                          <tr key={`${step.checklistId}-${index}`}>
                            <td>
                              <Link href={`${path}/${step.checklistId}`}>
                                <a>{step.name}</a>
                              </Link>
                              <span className="onboarding-table__note">
                                {step.title}
                              </span>
                            </td>
                            <td>{fullDay(step.dueDate)}</td>
                            <td>{waitingWords(step.waitingFor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </TableV2>
                  </div>
                )}
              </OnboardingCard>
            </div>
          )}
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};
