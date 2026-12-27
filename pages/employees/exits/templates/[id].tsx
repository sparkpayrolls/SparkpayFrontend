import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { ExitPerson } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { InputV2 } from '@/components/Input/Input.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import {
  checkDraft,
  newStep,
  starterDraft,
  ExitStepDraft,
  ExitDraft,
  toDraft,
  toInput,
} from '@/components/Exits/exit.helpers';
import { ExitStepEditor } from '@/components/Exits/exit-step-editor.component';
import { OnboardingFrame } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';

const LIST = '/employees/exits/templates';
const SECTIONS = [
  { kind: 'step', title: 'Steps', note: '', add: 'Add step' },
  {
    kind: 'access',
    title: 'Access to close',
    note: 'SparkPay does not close these for you. We email you if one is late.',
    add: 'Add access',
  },
] as const;

/** Writes a new template at /new, or changes the one in the address. */
const ExitTemplatePage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const copy = router.query.copy as string | undefined;
  const isNew = id === 'new';
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [draft, setDraft] = useState<ExitDraft | null>(null);
  const [people, setPeople] = useState<ExitPerson[]>([]);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    const from = id === 'new' ? copy : id;
    try {
      const [found, admins] = await Promise.all([
        from ? $api.exit.getTemplate(from) : null,
        $api.exit.getPeople(),
      ]);
      setPeople(admins);
      const next = found ? toDraft(found, admins) : starterDraft();
      setDraft(
        id === 'new' && found
          ? { ...next, name: `${next.name} (copy)`.slice(0, 120) }
          : next,
      );
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Template not loaded');
    }
  }, [id, copy]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const set = (change: Partial<ExitDraft>) => {
    // checked again on save, so a corrected box stops showing its problem
    setProblems({});
    setDraft((now) => now && { ...now, ...change });
  };
  // read from the latest draft, so two quick clicks both count
  // eslint-disable-next-line no-unused-vars
  const setSteps = (change: (steps: ExitStepDraft[]) => ExitStepDraft[]) => {
    setProblems({});
    setDraft((now) => now && { ...now, steps: change(now.steps) });
  };
  /** Swaps two steps of the same kind. */
  const move = (step: ExitStepDraft, other: ExitStepDraft) =>
    setSteps((steps) =>
      steps.map((row) => {
        if (row.key === step.key) return other;

        return row.key === other.key ? step : row;
      }),
    );

  const save = async () => {
    if (!draft) return;
    const found = checkDraft(draft);
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await $api.exit.saveTemplate(
        toInput(draft),
        isNew ? undefined : id,
      );
      toast.success('Template saved');
      await router.push(LIST);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const sure = await confirmation({
      title: 'Remove this template?',
      text: 'People who are already leaving keep the checklist they have.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    try {
      await $api.exit.removeTemplate(id as string);
      toast.success('Template removed');
      await router.push(LIST);
    } catch (error) {
      notifyError(error, 'Template not removed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Exit template">
      <Head>
        <title>Exit template</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this template." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && draft && (
        <OnboardingFrame
          back={{ href: LIST, label: 'Templates' }}
          title={isNew ? 'New template' : 'Template'}
          action={
            canWrite &&
            !isNew && (
              <Button
                label="Remove template"
                danger
                onClick={remove}
                disabled={busy}
              />
            )
          }
        >
          <fieldset disabled={!canWrite} className="onboarding__stack">
            <InputV2
              label="Name"
              id="template_name"
              labelFor="template_name"
              placeholder="Everyone who leaves"
              maxLength={120}
              value={draft.name}
              error={problems.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            {SECTIONS.map(({ kind, title, note, add }) => {
              const steps = draft.steps.filter((step) => step.kind === kind);

              return (
                <Fragment key={kind}>
                  <h2>{title}</h2>
                  {note && <p>{note}</p>}
                  {steps.map((step, index) => (
                    <ExitStepEditor
                      key={step.key}
                      step={step}
                      position={index + 1}
                      isLast={index === steps.length - 1}
                      people={people}
                      error={problems[step.key]}
                      onChange={(change) =>
                        setSteps((rows) =>
                          rows.map((row) =>
                            row.key === step.key ? { ...row, ...change } : row,
                          ),
                        )
                      }
                      onMove={(by) => move(step, steps[index + by])}
                      onRemove={() =>
                        setSteps((rows) =>
                          rows.filter(({ key }) => key !== step.key),
                        )
                      }
                    />
                  ))}
                  {draft.steps.length < 40 && (
                    <button
                      type="button"
                      className="onboarding-link"
                      onClick={() =>
                        setSteps((rows) => [...rows, newStep({ kind })])
                      }
                    >
                      {add}
                    </button>
                  )}
                </Fragment>
              );
            })}
            {problems.steps && (
              <p role="alert" className="text__text-sm text__danger">
                {problems.steps}
              </p>
            )}
          </fieldset>
          <FormError error={failure} title="Template not saved" />
          {canWrite && (
            <div className="onboarding__actions">
              <Button
                label="Save template"
                primary
                onClick={save}
                showSpinner={busy}
                disabled={busy}
              />
            </div>
          )}
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ExitTemplatePage, ['Employee', 'read']);
