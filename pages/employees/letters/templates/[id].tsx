import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { Options } from '@/components/AskHr/options.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  LetterTemplateInput,
  LetterTemplateKind,
  LetterTemplateOptions,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { InputV2 } from '@/components/Input/Input.component';
import {
  LetterEditor,
  WORDING_HELP,
} from '@/components/Letter/letter-editor.component';
import { hasWording, TEMPLATE_KINDS } from '@/components/Letter/letter.helpers';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { FormError } from '@/components/Shared/form-error.component';

const EMPTY: LetterTemplateInput = {
  kind: 'offer',
  name: '',
  blocks: [{ type: 'paragraph', text: '' }],
};

/** Writes a new template at /new, or changes the one in the address. */
const LetterTemplatePage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const isNew = id === 'new';
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [options, setOptions] = useState<LetterTemplateOptions | null>(null);
  const [template, setTemplate] = useState<LetterTemplateInput | null>(null);
  const [failed, setFailed] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      const [found, nextOptions] = await Promise.all([
        id === 'new' ? EMPTY : $api.letter.getTemplate(id),
        $api.letter.getOptions(),
      ]);
      setTemplate({ kind: found.kind, name: found.name, blocks: found.blocks });
      setOptions(nextOptions);
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Template not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const set = (change: Partial<LetterTemplateInput>) =>
    setTemplate((current) => current && { ...current, ...change });

  const save = async () => {
    if (!template) return;
    setBusy(true);
    setFailure(null);
    try {
      await $api.letter.saveTemplate(
        { ...template, name: template.name.trim() },
        isNew ? undefined : id,
      );
      toast.success('Template saved');
      await router.push('/employees/letters/templates');
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const sure = await confirmation({
      title: 'Remove this template?',
      text: 'Letters already started from it are not changed.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    setBusy(true);
    try {
      await $api.letter.removeTemplate(id as string);
      toast.success('Template removed');
      await router.push('/employees/letters/templates');
    } catch (error) {
      notifyError(error, 'Template not removed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Letter template">
      <Head>
        <title>Letter template</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this template." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && template && options && (
        <PageFrame
          back={{ href: '/employees/letters/templates', label: 'Templates' }}
          title={isNew ? 'New template' : template.name || 'Template'}
          action={
            canWrite &&
            !isNew && (
              <Button label="Remove" danger onClick={remove} disabled={busy} />
            )
          }
        >
          <div className="onboarding__stack">
            {isNew && options.starters.length > 0 && (
              <OnboardingCard
                title="Start from our wording"
                note="Have a lawyer check wording you rely on."
              >
                <div className="hr-actions">
                  {options.starters.map((starter) => (
                    <Button
                      key={starter.name}
                      label={starter.name}
                      aria-label={`Use: ${starter.name}`}
                      onClick={() => setTemplate(starter)}
                    />
                  ))}
                </div>
              </OnboardingCard>
            )}
            <OnboardingCard title="Details">
              <div className="onboarding-fields is-two">
                <InputV2
                  label="Name"
                  id="template_name"
                  labelFor="template_name"
                  maxLength={120}
                  value={template.name}
                  disabled={!canWrite}
                  onChange={(e) => set({ name: e.target.value })}
                />
                <label className="ask-hr__field">
                  Type
                  <select
                    value={template.kind}
                    disabled={!canWrite}
                    onChange={(e) =>
                      set({ kind: e.target.value as LetterTemplateKind })
                    }
                  >
                    <Options
                      options={TEMPLATE_KINDS.filter(
                        ({ value }) =>
                          // offered only while it is switched on (M07-04)
                          value !== 'reference' ||
                          template.kind === value ||
                          options.starters.some(({ kind }) => kind === value),
                      )}
                    />
                  </select>
                </label>
              </div>
            </OnboardingCard>
            <OnboardingCard title="Wording" note={WORDING_HELP}>
              <fieldset disabled={!canWrite}>
                <LetterEditor
                  blocks={template.blocks}
                  fields={options.fields}
                  onChange={(blocks) => set({ blocks })}
                />
              </fieldset>
            </OnboardingCard>
            <FormError error={failure} title="Template not saved" />
            {canWrite && (
              <div className="onboarding__actions">
                <Button
                  label="Save template"
                  primary
                  onClick={save}
                  showSpinner={busy}
                  disabled={
                    busy ||
                    !template.name.trim() ||
                    !hasWording(template.blocks)
                  }
                />
              </div>
            )}
          </div>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterTemplatePage, ['Employee', 'read']);
