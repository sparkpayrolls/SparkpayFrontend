import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { FormEvent, useCallback, useEffect, useState } from 'react';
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
import { InputV2 } from '@/components/Input/Input.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { CheckIns } from '@/components/Onboarding/check-ins.component';
import { FirstDayFields } from '@/components/Onboarding/first-day-fields.component';
import {
  FirstDayDraft,
  fullDay,
  kindLabel,
  STATE_CHIP,
  stateLabel,
  toFirstDay,
  toFirstDayDraft,
} from '@/components/Onboarding/onboarding.helpers';
import { FormError } from '@/components/Shared/form-error.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** One new hire's steps, and their first day. */
const OnboardingChecklistPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [checklist, setChecklist] = useState<Onboarding | null>(null);
  const [startDate, setStartDate] = useState('');
  const [firstDay, setFirstDay] = useState<FirstDayDraft>(toFirstDayDraft());
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      const found = await $api.onboarding.getChecklist(id);
      setChecklist(found);
      setStartDate(found.startDate);
      setFirstDay(toFirstDayDraft(found.firstDay));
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

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setBusy(true);
    try {
      setChecklist(
        await $api.onboarding.change(id as string, {
          startDate,
          firstDay: toFirstDay(firstDay),
        }),
      );
      toast.success('First day saved');
    } catch (error) {
      setFailure(error);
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
          <a aria-label={`Open letter: ${task.title}`}>Open letter</a>
        </Link>
      );
    }
    if (task.kind === 'upload') {
      return (
        <Link href="/employees/documents/requests">
          <a aria-label={`See request: ${task.title}`}>See request</a>
        </Link>
      );
    }
    const canTick =
      task.kind === 'todo' || (task.kind === 'ids' && task.state !== 'done');
    if (!canTick || !canWrite) return null;
    const label = task.state === 'done' ? 'Not done yet' : 'Mark as done';

    return (
      <button
        type="button"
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
        <div className="hr-document">
          <Link href="/employees/onboarding">
            <a>Back to onboarding</a>
          </Link>
          <p className="hr-document__filter">
            {personName(checklist.employee)} starts on{' '}
            {fullDay(checklist.startDate)}. {checklist.progress.done} of{' '}
            {checklist.progress.total} steps done.
          </p>
          <TableLayout title="Steps">
            <TableV2>
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Who</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {checklist.tasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      {task.title}
                      <div className="hr-document__note text__text-sm">
                        {task.note || kindLabel(task.kind)}
                      </div>
                    </td>
                    <td>{task.owner === 'company' ? 'HR' : 'New hire'}</td>
                    <td>{fullDay(task.dueDate)}</td>
                    <td>
                      <StatusChip
                        status={STATE_CHIP[task.state]}
                        label={stateLabel(task)}
                      />
                    </td>
                    <td>
                      <div className="hr-document__row-actions">
                        {action(task)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          <CheckIns onboardingId={checklist.id} />
          {canWrite && (
            <form
              className="hr-document-form hr-document__section"
              onSubmit={save}
            >
              <h2>First day</h2>
              <InputV2
                label="Start date"
                id="start_date"
                labelFor="start_date"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <p className="text__text-sm">
                A new date moves the other steps with it. Documents you already
                asked for keep their due date.
              </p>
              <FirstDayFields firstDay={firstDay} onChange={setFirstDay} />
              <FormError error={failure} title="First day not saved" />
              <div className="hr-document__actions">
                <Button
                  label="Save first day"
                  type="submit"
                  primary
                  showSpinner={busy}
                  disabled={busy || !startDate}
                />
                <Button
                  label="Remove checklist"
                  danger
                  onClick={remove}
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

export default withAuth(OnboardingChecklistPage, ['Employee', 'read']);
