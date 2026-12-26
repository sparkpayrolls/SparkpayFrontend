import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Onboarding, OnboardingTemplate } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

type Errors = Partial<
  Record<'employeeId' | 'templateId' | 'startDate', string>
>;

/** Gives one new hire a checklist from a template. */
export const StartOnboardingModal = NiceModal.create(() => (
  <ModalLayout title="Start onboarding">
    {(modal) => (
      <StartOnboardingForm
        onDone={(checklist) => {
          modal.resolve(checklist);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const StartOnboardingForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(checklist: Onboarding): void;
}) => {
  const [templates, setTemplates] = useState<OnboardingTemplate[] | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    $api.onboarding
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) => setFailure({ error, title: 'Templates not loaded' }));
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems: Errors = {
      ...(employeeId ? {} : { employeeId: 'Choose the new hire.' }),
      ...(templateId ? {} : { templateId: 'Choose a template.' }),
      ...(startDate ? {} : { startDate: 'Choose their start date.' }),
    };
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSaving(true);
    try {
      onDone(
        await $api.onboarding.start({ employeeId, templateId, startDate }),
      );
    } catch (error) {
      setFailure({ error, title: 'Onboarding not started' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <EmployeeSelect
        label="New hire"
        value={employeeId}
        error={errors.employeeId}
        onChange={setEmployeeId}
      />
      <div>
        <label className="ask-hr__field">
          Template
          <select
            value={templateId}
            aria-invalid={!!errors.templateId}
            aria-describedby="onboarding_template_error"
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Choose a template</option>
            <Options
              options={(templates || []).map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
            />
          </select>
        </label>
        <p
          id="onboarding_template_error"
          className="text__text-sm text__danger"
        >
          {errors.templateId}
        </p>
        {templates?.length === 0 && (
          <p>
            You have no templates yet.{' '}
            <Link href="/employees/onboarding/templates/new">
              <a>Add one</a>
            </Link>
          </p>
        )}
      </div>
      <InputV2
        label="Start date"
        id="onboarding_start"
        labelFor="onboarding_start"
        type="date"
        value={startDate}
        error={errors.startDate}
        onChange={(e) => setStartDate(e.target.value)}
      />
      <p className="text__text-sm">
        We save this date in their employment details, ask them for the
        documents and prepare the letters as drafts. You check and send each
        letter yourself.
      </p>
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Start"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
