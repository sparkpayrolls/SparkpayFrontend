import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LetterBlock, ReferenceLetter } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { HrNotice } from '../HrPage/hr-page.component';
import { LetterEditor, WORDING_HELP } from '../Letter/letter-editor.component';
import { LetterPreview } from '../Letter/letter-preview.component';
import { hasWording } from '../Letter/letter.helpers';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { doneWords } from './exit.helpers';
import { isSwitchedOff } from './final-pay-card.component';
import { openPaper } from './open-paper';

const CHIPS = {
  none: { status: 'draft', label: 'Not written' },
  draft: { status: 'draft', label: 'Draft' },
  waiting: { status: 'pending', label: 'Waiting' },
  released: { status: 'completed', label: 'With them' },
} as const;

const steps = (count: number) => `${count} ${count === 1 ? 'step' : 'steps'}`;

const stateWords = ({ state, stepsLeft, releasedAt }: ReferenceLetter) => {
  switch (state) {
    case 'none':
      return 'Write it now. They get it only when every step on this page is done.';
    case 'draft':
      return 'Only HR can see this. Approve it to let it go out.';
    case 'waiting':
      return stepsLeft
        ? `Approved. They get it when the last ${steps(stepsLeft)} are done.`.replace(
            'last 1 step are',
            'last step is',
          )
        : 'Approved. It will reach them in a few minutes.';
    default:
      return `They got it on ${doneWords(releasedAt as string)}.`;
  }
};

/**
 * A leaver's reference letter (M07-04). HR writes and approves it; the
 * server gives it to them once every exit step is done.
 */
export const ReferenceLetterCard = ({
  exitId,
  stepsDone,
  canWrite,
}: {
  exitId: string;
  /** read again when it changes: the last step releases the letter */
  stepsDone: number;
  canWrite: boolean;
}) => {
  const [letter, setLetter] = useState<ReferenceLetter | null>(null);
  const [blocks, setBlocks] = useState<LetterBlock[] | null>(null);
  const [isOff, setIsOff] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailure(undefined);
    try {
      setLetter(await $api.exit.getReference(exitId));
    } catch (error) {
      setIsOff(isSwitchedOff(error));
      setFailure({ error, title: 'Reference letter not loaded' });
    }
  }, [exitId]);

  useEffect(() => {
    load();
  }, [load, stepsDone]);

  if (isOff || (!letter && !failure)) return null;
  if (!letter) {
    return (
      <OnboardingCard title="Reference letter">
        <div className="onboarding-fields">
          <FormError {...(failure as { error: unknown; title: string })} />
          <Button
            label="Try again"
            aria-label="Load the reference letter again"
            onClick={load}
          />
        </div>
      </OnboardingCard>
    );
  }

  const run = async (title: string, action: () => Promise<void>) => {
    setBusy(true);
    setFailure(undefined);
    try {
      await action();
    } catch (error) {
      setFailure({ error, title });
    } finally {
      setBusy(false);
    }
  };

  const save = (approve: boolean, wording: LetterBlock[]) =>
    run(approve ? 'Letter not approved' : 'Letter not saved', async () => {
      const saved = await $api.exit.saveReference(exitId, wording, approve);
      setLetter(saved);
      setBlocks(null);
      toast.success(approve ? 'Letter approved' : 'Letter saved');
    });

  const approve = async () => {
    const sure = await confirmation({
      title: 'Approve this letter?',
      text: letter.stepsLeft
        ? 'It goes to them by itself when every step on this page is done.'
        : 'Every step is done, so it goes to them now.',
      okText: 'Approve',
      cancelText: 'Go back',
    });
    if (sure) await save(true, letter.blocks);
  };

  const withdraw = async () => {
    const isOut = letter.state === 'released';
    const sure = await confirmation({
      title: isOut ? 'Take this letter back?' : 'Delete this letter?',
      text: isOut
        ? 'They can no longer open it in SparkPay. A copy they saved stays with them.'
        : 'They have not seen it.',
      okText: isOut ? 'Take back' : 'Delete',
      cancelText: 'Keep',
    });
    if (!sure) return;
    await run(isOut ? 'Letter not taken back' : 'Letter not deleted', () =>
      $api.exit.withdrawReference(exitId).then(load),
    );
  };

  const isOpen = letter.state === 'draft' || letter.state === 'waiting';
  const missing = letter.content?.missing.map(({ label }) => label).join(', ');

  return (
    <OnboardingCard
      title="Reference letter"
      note={blocks ? WORDING_HELP : stateWords(letter)}
      aside={<StatusChip {...CHIPS[letter.state]} />}
    >
      <div className="onboarding-fields">
        {blocks && (
          <>
            <label className="ask-hr__field">
              Start again from
              <select
                value=""
                onChange={(e) =>
                  setBlocks(letter.templates[Number(e.target.value)].blocks)
                }
              >
                <option value="" disabled>
                  Choose a template
                </option>
                <Options
                  options={letter.templates.map(({ name }, index) => ({
                    value: String(index),
                    label: name,
                  }))}
                />
              </select>
            </label>
            <p>
              Keep to facts: their name, their role and their dates. The reason
              they left is not in the letter unless you write it.
            </p>
            <LetterEditor
              blocks={blocks}
              fields={letter.fields}
              onChange={setBlocks}
            />
          </>
        )}
        {!blocks && missing && (
          <HrNotice tone="problem">
            Missing from their record: {missing}. Add it there, or type it into
            the letter. Until then it cannot go out.
          </HrNotice>
        )}
        {!blocks && letter.content && <LetterPreview content={letter.content} />}
        <FormError error={failure?.error} title={failure?.title || ''} />
        <div className="onboarding__actions">
          {blocks && (
            <>
              <Button
                label="Save draft"
                primary
                onClick={() => save(false, blocks)}
                showSpinner={busy}
                disabled={busy || !hasWording(blocks)}
              />
              <Button
                label="Cancel"
                onClick={() => setBlocks(null)}
                disabled={busy}
              />
            </>
          )}
          {!blocks && letter.state === 'none' && canWrite && (
            <Button
              label="Write letter"
              onClick={() => setBlocks(letter.templates[0].blocks)}
            />
          )}
          {!blocks && letter.state === 'draft' && canWrite && (
            <Button
              label="Approve"
              aria-label="Approve the reference letter"
              primary
              onClick={approve}
              showSpinner={busy}
              disabled={busy || !!missing}
            />
          )}
          {!blocks && letter.state !== 'none' && (
            <Button
              label="Open PDF"
              aria-label="Open the reference letter"
              onClick={() =>
                run('Letter not opened', () =>
                  openPaper(exitId, 'reference-letter'),
                )
              }
              disabled={busy}
            />
          )}
          {!blocks && isOpen && canWrite && (
            <Button
              label="Edit"
              aria-label="Edit the reference letter"
              onClick={() => setBlocks(letter.blocks)}
              disabled={busy}
            />
          )}
          {!blocks && letter.state !== 'none' && canWrite && (
            <button
              type="button"
              className="onboarding-link is-danger"
              onClick={withdraw}
              disabled={busy}
            >
              {letter.state === 'released' ? 'Take back' : 'Delete letter'}
            </button>
          )}
        </div>
      </div>
    </OnboardingCard>
  );
};
