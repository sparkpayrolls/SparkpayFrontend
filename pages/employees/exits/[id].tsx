import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { Exit, ExitReason, ExitTask } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { reasonLabel, TASK_CHIP } from '@/components/Exits/exit.helpers';
import { GiveStepModal } from '@/components/Exits/give-step-modal.component';
import { ReasonSelect } from '@/components/Exits/reason-select.component';
import { InputV2 } from '@/components/Input/Input.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { FormError } from '@/components/Shared/form-error.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const ROLE: Record<ExitTask['owner']['kind'], string> = {
  leaver: 'Leaving',
  manager: 'Line manager',
  administrator: 'Administrator',
};

/** One person's exit: who has confirmed what. */
const ExitPage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [exit, setExit] = useState<Exit | null>(null);
  const [lastDay, setLastDay] = useState('');
  const [reason, setReason] = useState<ExitReason>('other');
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      const found = await $api.exit.getExit(id);
      setExit(found);
      setLastDay(found.lastDay);
      setReason(found.reason);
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

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setBusy(true);
    try {
      setExit(await $api.exit.change(id as string, { lastDay, reason }));
      toast.success('Exit details saved');
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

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
    const label = done ? 'Not done yet' : 'Confirm';

    return (
      <div className="hr-document__row-actions">
        {task.mine && (
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm(task)}
            aria-label={`${label}: ${task.title}`}
          >
            {label}
          </button>
        )}
        {canWrite && !done && (
          <button
            type="button"
            disabled={busy}
            onClick={() => give(task)}
            aria-label={`Give to someone else: ${task.title}`}
          >
            Give to someone else
          </button>
        )}
      </div>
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
        <div className="hr-document">
          <Link href="/employees/exits">
            <a>Back to people leaving</a>
          </Link>
          <p className="hr-document__filter">
            {exit.employee.name}&apos;s last day is {fullDay(exit.lastDay)}.{' '}
            {reasonLabel(exit.reason)}.{' '}
            {exit.progress.done === exit.progress.total
              ? 'Every step is done.'
              : `${exit.progress.done} of ${exit.progress.total} steps done.`}
          </p>
          <TableLayout title="Steps">
            <TableV2>
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Who confirms it</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {exit.tasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      {task.title}
                      {task.note && (
                        <div className="hr-document__note text__text-sm">
                          {task.note}
                        </div>
                      )}
                    </td>
                    <td>
                      {task.mine ? 'You' : task.owner.name}
                      <div className="text__text-sm">
                        {ROLE[task.owner.kind]}
                      </div>
                    </td>
                    <td>{fullDay(task.dueDate)}</td>
                    <td>
                      <StatusChip {...TASK_CHIP[task.state]} />
                    </td>
                    <td>{actions(task)}</td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          <p className="text__text-sm hr-document__filter">
            Only the person named on a step can confirm it. This checklist does
            not change their salary or remove them from payroll.
          </p>
          {canWrite && (
            <form
              className="hr-document-form hr-document__section"
              onSubmit={save}
            >
              <h2>Exit details</h2>
              <InputV2
                label="Last day"
                id="last_day"
                labelFor="last_day"
                type="date"
                required
                value={lastDay}
                onChange={(e) => setLastDay(e.target.value)}
              />
              <p className="text__text-sm">
                A new date moves every step with it.
              </p>
              <ReasonSelect value={reason} onChange={setReason} />
              <FormError error={failure} title="Exit details not saved" />
              <div className="hr-document__actions">
                <Button
                  label="Save"
                  type="submit"
                  primary
                  showSpinner={busy}
                  disabled={busy || !lastDay}
                />
                <Button
                  label="Remove checklist"
                  danger
                  onClick={cancel}
                  disabled={busy}
                />
              </div>
            </form>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ExitPage, ['Employee', 'read']);
