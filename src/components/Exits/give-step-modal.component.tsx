import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Exit, ExitPerson, ExitTask } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { toOwner } from './exit.helpers';
import { OwnerSelect } from './owner-select.component';

type IGiveStep = { exitId: string; task: ExitTask };

/** Hands an unfinished step to someone else. */
export const GiveStepModal = NiceModal.create((props: IGiveStep) => (
  <ModalLayout title="Change person">
    {(modal) => (
      <GiveStepForm
        {...props}
        onDone={(exit) => {
          modal.resolve(exit);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const GiveStepForm = ({
  exitId,
  task,
  onDone,
}: IGiveStep & {
  // eslint-disable-next-line no-unused-vars
  onDone(exit: Exit): void;
}) => {
  const [people, setPeople] = useState<ExitPerson[]>([]);
  const [owner, setOwner] = useState('');
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    $api.exit
      .getPeople()
      .then(setPeople)
      .catch((error) => setFailure({ error, title: 'People not loaded' }));
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(undefined);
    setSaving(true);
    try {
      onDone(await $api.exit.giveTo(exitId, task.id, toOwner(owner)));
    } catch (error) {
      setFailure({ error, title: 'Step not changed' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit}>
      <p>
        {task.title}. {task.owner.name || 'Nobody'} confirms this now. After you
        change it, only the new person can.
      </p>
      <div className="onboarding-fields">
      <OwnerSelect
          value={owner}
          people={people}
          withoutLeaver={task.kind === 'access'}
          onChange={setOwner}
        />
      </div>
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Save"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving || !owner}
      />
    </form>
  );
};
