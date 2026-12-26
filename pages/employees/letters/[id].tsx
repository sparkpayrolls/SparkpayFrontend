import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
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
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { openInNewTab } from '@/components/HrDocument/hr-document.helpers';
import { InputV2 } from '@/components/Input/Input.component';
import { LetterEditor } from '@/components/Letter/letter-editor.component';
import { LetterPreview } from '@/components/Letter/letter-preview.component';
import { LetterProgress } from '@/components/Letter/letter-progress.component';
import { LetterTimeline } from '@/components/Letter/letter-timeline.component';
import {
  hasWording,
  LETTER_STATUSES,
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
    });

  const draft = letter?.status === 'draft';
  const canEdit = canWrite && draft;
  const written = letter?.source === 'written';
  const canSave =
    changed && !busy && !!title.trim() && (!written || hasWording(blocks));

  return (
    <DashboardLayout pageTitle="Letter">
      <Head>
        <title>Letter</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this letter." />
          <button type="button" onClick={load}>
            Try again
          </button>
        </>
      )}
      {enabled && letter && (
        <div>
          <Link href="/employees/letters">
            <a>Back to letters</a>
          </Link>
          <div className="hr-document__header">
            <div>
              <h1>{letter.title}</h1>
              <p>
                {LETTER_STATUSES[letter.status]}. For{' '}
                {personName(letter.employee)}
                {letter.version > 1 && `, version ${letter.version}`}
              </p>
            </div>
            <div className="hr-document__actions">
              <Button
                label="Open PDF"
                onClick={openPdf}
                disabled={busy || changed}
              />
              {canEdit && (
                <>
                  <Button
                    label="Save"
                    primary={changed}
                    onClick={save}
                    disabled={!canSave}
                  />
                  <Button
                    label="Send to sign"
                    primary={!changed}
                    onClick={send}
                    disabled={busy || changed || !letter.ready}
                  />
                  <Button
                    label="Delete draft"
                    danger
                    onClick={remove}
                    disabled={busy}
                  />
                </>
              )}
            </div>
          </div>
          {changed && (
            <p role="status">
              You have changes that are not saved. Save to update the preview
              and the PDF.
            </p>
          )}
          {letter.content.missing.length > 0 && (
            <p role="alert" className="text__danger">
              This letter cannot be sent yet. Missing from the employee&apos;s
              record:{' '}
              {letter.content.missing.map(({ label }) => label).join(', ')}. Add
              it to the record, or type it into the letter.
            </p>
          )}
          {letter.content.unknownFields.length > 0 && (
            <p className="text__danger">
              Not a field, so it will show as typed:{' '}
              {letter.content.unknownFields
                .map((name) => `{{${name}}}`)
                .join(', ')}
            </p>
          )}
          {!draft && (
            <LetterProgress
              letter={letter}
              canWrite={canWrite}
              onChange={show}
            />
          )}
          {canEdit && (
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
          )}
          {draft && written && (
            <div className="letter-layout">
              {canEdit && (
                <section>
                  <h2>Wording</h2>
                  <p>Changes here do not change the template.</p>
                  <LetterEditor
                    blocks={blocks}
                    fields={fields}
                    onChange={(next) => {
                      setBlocks(next);
                      setChanged(true);
                    }}
                  />
                </section>
              )}
              <section>
                <h2>Preview</h2>
                <LetterPreview content={letter.content} />
              </section>
            </div>
          )}
          {draft && !written && (
            <p>This letter is a finished PDF. Open it to read it.</p>
          )}
          {(!draft || letter.version > 1) && (
            <LetterTimeline
              key={`${letter.id}-${letter.status}`}
              letterId={letter.id}
            />
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterPage, ['Employee', 'read']);
