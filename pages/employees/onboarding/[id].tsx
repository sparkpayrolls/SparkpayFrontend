import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { Onboarding, OnboardingTask } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { BuddyCard } from '@/components/Onboarding/buddy-card.component';
import { CheckIns } from '@/components/Onboarding/check-ins.component';
import { FirstDayCard } from '@/components/Onboarding/first-day-card.component';
import {
  fullDay,
  STATE_CHIP,
  startWords,
  stateLabel,
} from '@/components/Onboarding/onboarding.helpers';
import {
  OnboardingCard,
  OnboardingFrame,
  StepsDone,
} from '@/components/Onboarding/onboarding-frame.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';

/** One new hire's steps, and their first day. */
const OnboardingChecklistPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [checklist, setChecklist] = useState<Onboarding | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setChecklist(await $api.onboarding.getChecklist(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Checklist not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const mark = async (task: OnboardingTask) => {
    setBusy(true);
    try {
      setChecklist(
        await $api.onboarding.mark(
          id as string,
          task.id,
          task.state !== 'done',
        ),
      );
    } catch (error) {
      notifyError(error, 'Step not saved');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const sure = await confirmation({
      title: 'Remove this checklist?',
      text: 'Documents they have not uploaded will no longer be asked for, and letters you have not sent are deleted. Anything already uploaded, sent or signed stays.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    try {
      await $api.onboarding.remove(id as string);
      toast.success('Checklist removed');
      await router.push('/employees/onboarding');
    } catch (error) {
      notifyError(error, 'Checklist not removed');
    } finally {
      setBusy(false);
    }
  };

  const action = (task: OnboardingTask) => {
    if (task.kind === 'sign' && task.letterId) {
      return (
        <Link href={`/employees/letters/${task.letterId}`}>
          <a
            className="onboarding-link"
            aria-label={`Open letter: ${task.title}`}
          >
            Open letter
          </a>
        </Link>
      );
    }
    if (task.kind === 'upload') {
      return (
        <Link href="/employees/documents/requests">
          <a
            className="onboarding-link"
            aria-label={`See request: ${task.title}`}
          >
            See request
          </a>
        </Link>
      );
    }
    const canTick =
      task.kind === 'todo' || (task.kind === 'ids' && task.state !== 'done');
    if (!canTick || !canWrite) return null;
    const label = task.state === 'done' ? 'Undo' : 'Mark as done';

    return (
      <button
        type="button"
        className="onboarding-link"
        disabled={busy}
        onClick={() => mark(task)}
        aria-label={`${label}: ${task.title}`}
      >
        {label}
      </button>
    );
  };

  return (
    <DashboardLayout pageTitle="Onboarding checklist">
      <Head>
        <title>Onboarding checklist</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this checklist." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && checklist && (
        <OnboardingFrame
          back={{ href: '/employees/onboarding', label: 'Onboarding' }}
          title={personName(checklist.employee)}
          note={`${checklist.templateName} · ${startWords(checklist.startDate)}`}
          action={
            canWrite && (
              <Button
                label="Remove checklist"
                danger
                onClick={remove}
                disabled={busy}
              />
            )
          }
        >
          <div className="onboarding__columns">
            <div className="onboarding__stack">
              <OnboardingCard
                title="Steps"
                aside={<StepsDone {...checklist.progress} />}
              >
                <ul className="onboarding-rows">
                  {checklist.tasks.map((task) => (
                    <li key={task.id} className="onboarding-row">
                      <div className="onboarding-row__main">
                        <strong>{task.title}</strong>
                        <span className="onboarding-row__meta">
                          {task.owner === 'company' ? 'HR' : 'New hire'} · Due{' '}
                          {fullDay(task.dueDate)}
                        </span>
                        {task.note && (
                          <span className="onboarding-row__meta">
                            {task.note}
                          </span>
                        )}
                      </div>
                      <StatusChip
                        status={STATE_CHIP[task.state]}
                        label={stateLabel(task)}
                      />
                      <div className="onboarding-row__action">
                        {action(task)}
                      </div>
                    </li>
                  ))}
                </ul>
              </OnboardingCard>
              <CheckIns onboardingId={checklist.id} />
            </div>
            <div className="onboarding__stack">
              <FirstDayCard
                checklist={checklist}
                canWrite={canWrite}
                onSaved={setChecklist}
              />
              <BuddyCard
                checklist={checklist}
                canWrite={canWrite}
                onSaved={setChecklist}
              />
            </div>
          </div>
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(OnboardingChecklistPage, ['Employee', 'read']);
