import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Exit, ExitReason, ExitTemplate } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { ReasonSelect } from './reason-select.component';

type Errors = Partial<Record<'employeeId' | 'templateId' | 'lastDay', string>>;

/** Gives someone who is leaving a checklist from a template. */
export const StartExitModal = NiceModal.create(() => (
  <ModalLayout title="Start an exit checklist">
    {(modal) => (
      <StartExitForm
        onDone={(exit) => {
          modal.resolve(exit);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const StartExitForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(exit: Exit): void;
}) => {
  const [templates, setTemplates] = useState<ExitTemplate[] | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [reason, setReason] = useState<ExitReason>('resignation');
  const [lastDay, setLastDay] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    $api.exit
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) => setFailure({ error, title: 'Templates not loaded' }));
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems: Errors = {
      ...(employeeId ? {} : { employeeId: 'Choose who is leaving.' }),
      ...(templateId ? {} : { templateId: 'Choose a template.' }),
      ...(lastDay ? {} : { lastDay: 'Choose their last day.' }),
    };
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSaving(true);
    try {
      onDone(
        await $api.exit.start({ employeeId, templateId, reason, lastDay }),
      );
    } catch (error) {
      setFailure({ error, title: 'Exit checklist not started' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <EmployeeSelect
        label="Who is leaving"
        value={employeeId}
        error={errors.employeeId}
        onChange={setEmployeeId}
      />
      <div className="onboarding-fields">
      <InputV2
        label="Last day"
        id="exit_last_day"
        labelFor="exit_last_day"
        type="date"
        value={lastDay}
        error={errors.lastDay}
        onChange={(e) => setLastDay(e.target.value)}
      />
      <ReasonSelect value={reason} onChange={setReason} />
      <div>
        <label className="ask-hr__field">
          Template
          <select
            value={templateId}
            aria-invalid={!!errors.templateId}
            aria-describedby="exit_template_error"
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
        <p id="exit_template_error" className="text__text-sm text__danger">
          {errors.templateId}
        </p>
        {templates?.length === 0 && (
          <p>
            You have no templates yet.{' '}
            <Link href="/employees/exits/templates/new">
              <a>Add one</a>
            </Link>
          </p>
        )}
      </div>
      </div>
      <p className="text__text-sm">
        We tell everyone who has a step. From their last day they can only read
        payslips and letters in the app, for 12 months. This does not change
        their salary or payroll.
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
