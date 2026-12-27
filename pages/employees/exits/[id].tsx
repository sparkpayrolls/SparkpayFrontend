import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { Exit, ExitTask } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ExitDetailsCard } from '@/components/Exits/exit-details-card.component';
import { FinalPayCard } from '@/components/Exits/final-pay-card.component';
import { ReferenceLetterCard } from '@/components/Exits/reference-letter-card.component';
import { TasksCard } from '@/components/Exits/tasks-card.component';
import { LeaverLoanCard } from '@/components/StaffLoans/leaver-loan-card.component';
import { GiveStepModal } from '@/components/Exits/give-step-modal.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { OnboardingFrame } from '@/components/Onboarding/onboarding-frame.component';

/** One person's exit: who has confirmed what. */
const ExitPage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const seesPay = Util.canActivate([['Payroll', 'read']], administrator);
  const [exit, setExit] = useState<Exit | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setExit(await $api.exit.getExit(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Exit checklist not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const confirm = async (task: ExitTask) => {
    setBusy(true);
    try {
      setExit(
        await $api.exit.confirm(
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

  const give = (task: ExitTask) =>
    NiceModal.show(GiveStepModal, { exitId: id as string, task }).then(
      (changed) => setExit(changed as Exit),
    );

  const cancel = async () => {
    const sure = await confirmation({
      title: 'Remove this exit checklist?',
      text: 'Do this if they are staying, or if you started it by mistake. They, their manager and everyone named on a step will no longer see it.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    try {
      await $api.exit.cancel(id as string);
      toast.success('Exit checklist removed');
      await router.push('/employees/exits');
    } catch (error) {
      notifyError(error, 'Exit checklist not removed');
    } finally {
      setBusy(false);
    }
  };

  const actions = (task: ExitTask) => {
    const done = task.state === 'done';
    const label = done ? 'Undo' : 'Confirm';

    return (
      <>
        {task.mine && (
          <button
            type="button"
            className="onboarding-link"
            disabled={busy}
            onClick={() => confirm(task)}
            aria-label={`${label}: ${task.title}`}
          >
            {label}
          </button>
        )}{' '}
        {canWrite && !done && (
          <button
            type="button"
            className="onboarding-link"
            disabled={busy}
            onClick={() => give(task)}
            aria-label={`Change person: ${task.title}`}
          >
            Change person
          </button>
        )}
      </>
    );
  };

  return (
    <DashboardLayout pageTitle="Exit checklist">
      <Head>
        <title>Exit checklist</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this exit checklist." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && exit && (
        <OnboardingFrame
          back={{ href: '/employees/exits', label: 'Leaving' }}
          title={exit.employee.name}
          note={`${exit.templateName} · Last day ${fullDay(exit.lastDay)}`}
          action={
            canWrite && (
              <Button
                label="Remove checklist"
                danger
                onClick={cancel}
                disabled={busy}
              />
            )
          }
        >
          <div className="onboarding__columns">
            <div className="onboarding__stack">
              <TasksCard
                title="Steps"
                note="Only the person named on a step can confirm it."
                tasks={exit.tasks.filter(({ kind }) => kind === 'step')}
                actions={actions}
              />
              <TasksCard
                title="Access to close"
                note="Close each one yourself, then confirm it here."
                tasks={exit.tasks.filter(({ kind }) => kind === 'access')}
                actions={actions}
              />
              {seesPay && (
                <FinalPayCard
                  // worked out again when the last day or the reason changes
                  key={`${exit.lastDay}-${exit.reason}`}
                  exit={exit}
                  canWrite={Util.canActivate(
                    [['Payroll', 'write']],
                    administrator,
                  )}
                />
              )}
              <ReferenceLetterCard
                key={exit.lastDay}
                exitId={exit.id}
                stepsDone={exit.progress.done}
                canWrite={canWrite}
              />
            </div>
            <div className="onboarding__stack">
              <ExitDetailsCard
                exit={exit}
                canWrite={canWrite}
                onSaved={setExit}
              />
              <LeaverLoanCard employeeId={exit.employee.id} />
            </div>
          </div>
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ExitPage, ['Employee', 'read']);
