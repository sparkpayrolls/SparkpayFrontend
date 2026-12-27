import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { HrNotice } from '@/components/HrPage/hr-page.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { LetterBlock, LetterDetails, LetterField } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { openInNewTab } from '@/components/HrDocument/hr-document.helpers';
import { InputV2 } from '@/components/Input/Input.component';
import {
  LetterEditor,
  WORDING_HELP,
} from '@/components/Letter/letter-editor.component';
import { OfferDetails } from '@/components/Letter/offer-details.component';
import { LetterPreview } from '@/components/Letter/letter-preview.component';
import { LetterProgress } from '@/components/Letter/letter-progress.component';
import { LetterTimeline } from '@/components/Letter/letter-timeline.component';
import {
  hasWording,
  LETTER_STATUSES,
  recipientName,
} from '@/components/Letter/letter.helpers';
import { SendLetterModal } from '@/components/Letter/send-letter-modal.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';

const PDF_LINK_MS = 60_000;

const LetterPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [letter, setLetter] = useState<LetterDetails | null>(null);
  const [fields, setFields] = useState<LetterField[]>([]);
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<LetterBlock[]>([]);
  const [changed, setChanged] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = (next: LetterDetails) => {
    setLetter(next);
    setTitle(next.title);
    setBlocks(next.blocks);
    setChanged(false);
  };

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      const [found, options] = await Promise.all([
        $api.letter.getLetter(id),
        $api.letter.getOptions(),
      ]);
      setFields(options.fields);
      show(found);
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Letter not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const run = async (failure: string, action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error, failure);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run('Letter not saved', async () => {
      show(
        await $api.letter.saveLetter(id as string, {
          title: title.trim(),
          ...(letter?.source === 'written' ? { blocks } : {}),
        }),
      );
      toast.success('Letter saved');
    });

  const openPdf = () =>
    run('PDF not opened', () =>
      openInNewTab(async () => {
        const url = URL.createObjectURL(await $api.letter.getPdf(id as string));
        setTimeout(() => URL.revokeObjectURL(url), PDF_LINK_MS);

        return url;
      }),
    );

  const remove = async () => {
    const sure = await confirmation({
      title: 'Delete this draft?',
      text: 'The letter is deleted. The template it came from is not changed.',
      okText: 'Delete',
      cancelText: 'Keep',
    });
    if (!sure) return;
    await run('Letter not deleted', async () => {
      await $api.letter.removeLetter(id as string);
      toast.success('Letter deleted');
      await router.push('/employees/letters');
    });
  };

  const send = () =>
    NiceModal.show(SendLetterModal, { letterId: id }).then((sent) => {
      show(sent as LetterDetails);
      toast.success('Letter sent');
      // only a fresh read says whether you are the one to sign it now
      load();
    });

  const draft = letter?.status === 'draft';
  const canEdit = canWrite && draft;
  const written = letter?.source === 'written';
  const canSave =
    changed && !busy && !!title.trim() && (!written || hasWording(blocks));

  const missing = letter?.content.missing.map(({ label }) => label).join(', ');
  const unknown = letter?.content.unknownFields
    .map((name) => `{{${name}}}`)
    .join(', ');

  return (
    <DashboardLayout pageTitle="Letter">
      <Head>
        <title>Letter</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this letter." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && letter && (
        <PageFrame
          back={{ href: '/employees/letters', label: 'Letters' }}
          title={letter.title}
          note={[
            recipientName(letter),
            LETTER_STATUSES[letter.status],
            letter.version > 1 && `Version ${letter.version}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          action={
            <div className="hr-actions">
              <Button
                label="Open PDF"
                onClick={openPdf}
                disabled={busy || changed}
              />
              {canEdit && (
                <Button
                  label="Send to sign"
                  primary
                  onClick={send}
                  disabled={busy || changed || !letter.ready}
                />
              )}
            </div>
          }
        >
          {missing && (
            <HrNotice tone="problem">
              This letter cannot be sent yet. Missing from the{' '}
              {letter.offer
                ? "candidate's details"
                : "employee's record"}
              : {missing}. Add it there, or type it into the letter.
            </HrNotice>
          )}
          {unknown && (
            <HrNotice tone="problem">
              Not a field, so it will show as typed: {unknown}
            </HrNotice>
          )}
          {draft && letter.offer && (
            <OfferDetails
              letter={letter}
              canWrite={canWrite && !changed}
              onChange={show}
            />
          )}
          {draft && (
            <div
              className={
                canEdit && written ? 'onboarding__halves' : 'onboarding__stack'
              }
            >
              {canEdit && (
                <OnboardingCard
                  title={written ? 'Wording' : 'Finished PDF'}
                  note={written ? WORDING_HELP : 'Open the PDF to read it.'}
                >
                  <div className="onboarding-fields">
                    <InputV2
                      label="Title"
                      id="letter_title"
                      labelFor="letter_title"
                      maxLength={120}
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setChanged(true);
                      }}
                    />
                    {written && (
                      <LetterEditor
                        blocks={blocks}
                        fields={fields}
                        onChange={(next) => {
                          setBlocks(next);
                          setChanged(true);
                        }}
                      />
                    )}
                    <div className="onboarding__actions">
                      <Button label="Save" onClick={save} disabled={!canSave} />
                      <button
                        type="button"
                        className="onboarding-link is-danger"
                        onClick={remove}
                        disabled={busy}
                      >
                        Delete draft
                      </button>
                      <p role="status">
                        {changed && 'Not saved. Save to update the preview.'}
                      </p>
                    </div>
                  </div>
                </OnboardingCard>
              )}
              {written && (
                <OnboardingCard title="Preview">
                  <LetterPreview content={letter.content} />
                </OnboardingCard>
              )}
              {!written && !canEdit && (
                <p>This letter is a finished PDF. Open it to read it.</p>
              )}
            </div>
          )}
          {(!draft || letter.version > 1) && (
            <div
              className={
                draft ? 'onboarding__stack is-after' : 'onboarding__columns'
              }
            >
              {!draft && (
                <LetterProgress
                  letter={letter}
                  canWrite={canWrite}
                  onChange={show}
                />
              )}
              <LetterTimeline
                key={`${letter.id}-${letter.status}`}
                letterId={letter.id}
                recipient={letter.offer ? 'candidate' : 'employee'}
              />
            </div>
          )}
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterPage, ['Employee', 'read']);
