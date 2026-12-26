import { FormEvent, useState } from 'react';
import { TimeProject, TimeProjectInput } from 'src/api/types';
import { Button } from '@/components/Button/Button.component';
import { FormError } from '@/components/Shared/form-error.component';

interface ProjectFormProps {
  /** the project to change; a new one is added when left out */
  project?: TimeProject;
  /** clients already in use, offered while typing */
  clients: string[];
  onSave: (_project: TimeProjectInput) => Promise<void>;
  onCancel: () => void;
}

export const ProjectForm = ({
  project,
  clients,
  onSave,
  onCancel,
}: ProjectFormProps) => {
  const [name, setName] = useState(project?.name ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [billable, setBillable] = useState(project?.billable ?? false);
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setSaving(true);
    try {
      // closes this form when it works
      await onSave({ name: name.trim(), client: client.trim(), billable });
    } catch (error) {
      setFailure(error);
      setSaving(false);
    }
  };

  return (
    <form className="ask-hr__card ask-hr__form" onSubmit={onSubmit}>
      <h2 className="ask-hr__title">
        {project ? `Change ${project.name}` : 'Add a project'}
      </h2>
      <label className="ask-hr__field">
        Project name
        <input
          value={name}
          maxLength={80}
          required
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="ask-hr__field">
        Client (optional)
        <input
          value={client}
          maxLength={80}
          list="time-tracking-clients"
          onChange={(e) => setClient(e.target.value)}
        />
      </label>
      <datalist id="time-tracking-clients">
        {clients.map((known) => (
          <option key={known} value={known} />
        ))}
      </datalist>
      <label className="ask-hr__choice">
        <input
          type="checkbox"
          checked={billable}
          onChange={() => setBillable(!billable)}
        />
        This work is billable
      </label>
      <FormError error={failure} title="Project not saved" />
      <div className="flex gap-2">
        <Button
          label="Save"
          type="submit"
          primary
          showSpinner={saving}
          disabled={saving || !name.trim()}
        />
        <Button label="Cancel" onClick={onCancel} disabled={saving} />
      </div>
    </form>
  );
};
