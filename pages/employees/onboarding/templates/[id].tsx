import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HrDocument, LetterTemplate } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { InputV2 } from '@/components/Input/Input.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { FirstDayFields } from '@/components/Onboarding/first-day-fields.component';
import {
  checkDraft,
  newStep,
  starterDraft,
  StepDraft,
  TemplateDraft,
  toDraft,
  toInput,
} from '@/components/Onboarding/onboarding.helpers';
import {
  OnboardingCard,
  OnboardingFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { StepEditor } from '@/components/Onboarding/step-editor.component';
import { FormError } from '@/components/Shared/form-error.component';

const LIST = '/employees/onboarding/templates';

/** Writes a new template at /new, or changes the one in the address. */
const OnboardingTemplatePage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const hasDocuments = isFeatureOn('documents');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const copy = router.query.copy as string | undefined;
  const isNew = id === 'new';
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [letters, setLetters] = useState<LetterTemplate[]>([]);
  const [policies, setPolicies] = useState<HrDocument[]>([]);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    const from = id === 'new' ? copy : id;
    try {
      const [found, letterPage, policyPage] = await Promise.all([
        from ? $api.onboarding.getTemplate(from) : null,
        hasDocuments ? $api.letter.getTemplates({ limit: 100 }) : null,
        hasDocuments
          ? $api.hrDocument.getDocuments({ kind: 'policy', limit: 100 })
          : null,
      ]);
      setLetters(letterPage?.data || []);
      setPolicies(
        (policyPage?.data || []).filter(
          ({ mustAcknowledge }) => mustAcknowledge,
        ),
      );
      const next = found ? toDraft(found) : starterDraft(hasDocuments);
      setDraft(
        id === 'new' && found
          ? { ...next, name: `${next.name} (copy)`.slice(0, 120) }
          : next,
      );
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Template not loaded');
    }
  }, [id, copy, hasDocuments]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const set = (change: Partial<TemplateDraft>) => {
    // checked again on save, so a corrected box stops showing its problem
    setProblems({});
    setDraft((now) => now && { ...now, ...change });
  };
  // read from the latest draft, so two quick clicks both count
  // eslint-disable-next-line no-unused-vars
  const setSteps = (change: (steps: StepDraft[]) => StepDraft[]) => {
    setProblems({});
    setDraft((now) => now && { ...now, steps: change(now.steps) });
  };
  const move = (index: number, by: -1 | 1) =>
    setSteps((steps) => {
      const next = [...steps];
      [next[index], next[index + by]] = [next[index + by], next[index]];

      return next;
    });

  const save = async () => {
    if (!draft) return;
    const found = checkDraft(draft);
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await $api.onboarding.saveTemplate(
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
      text: 'New hires who already have a checklist from it keep theirs.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    try {
      await $api.onboarding.removeTemplate(id as string);
      toast.success('Template removed');
      await router.push(LIST);
    } catch (error) {
      notifyError(error, 'Template not removed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Onboarding template">
      <Head>
        <title>Onboarding template</title>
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
              placeholder="Sales, Lagos"
              maxLength={120}
              value={draft.name}
              error={problems.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <h2>Steps</h2>
            {draft.steps.map((step, index) => (
              <StepEditor
                key={step.key}
                step={step}
                position={index + 1}
                isLast={index === draft.steps.length - 1}
                hasDocuments={hasDocuments}
                letters={letters}
                policies={policies}
                error={problems[step.key]}
                onChange={(change) =>
                  setSteps((steps) =>
                    steps.map((row) =>
                      row.key === step.key ? { ...row, ...change } : row,
                    ),
                  )
                }
                onMove={(by) => move(index, by)}
                onRemove={() =>
                  setSteps((steps) =>
                    steps.filter(({ key }) => key !== step.key),
                  )
                }
              />
            ))}
            {problems.steps && (
              <p role="alert" className="text__text-sm text__danger">
                {problems.steps}
              </p>
            )}
            {draft.steps.length < 40 && (
              <button
                type="button"
                className="onboarding-link"
                onClick={() => setSteps((steps) => [...steps, newStep()])}
              >
                Add step
              </button>
            )}
            <OnboardingCard title="First day" note="Optional">
              <div className="onboarding-fields is-two">
                <FirstDayFields
                  firstDay={draft.firstDay}
                  onChange={(firstDay) => set({ firstDay })}
                />
              </div>
            </OnboardingCard>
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

export default withAuth(OnboardingTemplatePage, ['Employee', 'read']);
