/** M06-05: letter templates, and letters while HR prepares them. */
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import moment from 'moment';
import { useRouter } from 'next/router';
import { ReactElement, useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, LetterBlock, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { LetterEditor } from '@/components/Letter/letter-editor.component';
import { NewLetterForm } from '@/components/Letter/new-letter-modal.component';
import { ReplacePdfForm } from '@/components/Letter/replace-pdf-modal.component';
import { SendLetterForm } from '@/components/Letter/send-letter-modal.component';
import LettersPage from '../../pages/employees/letters';
import LetterBatchPage from '../../pages/employees/letters/batches/[id]';
import LetterPage from '../../pages/employees/letters/[id]';
import TemplatesPage from '../../pages/employees/letters/templates';
import TemplatePage from '../../pages/employees/letters/templates/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    letter: {
      getTemplates: jest.fn(),
      getForLetters: jest.fn(),
      getTemplate: jest.fn(),
      getOptions: jest.fn(),
      saveTemplate: jest.fn(),
      removeTemplate: jest.fn(),
      getLetters: jest.fn(),
      getLetter: jest.fn(),
      saveLetter: jest.fn(),
      start: jest.fn(),
      upload: jest.fn(),
      getPdf: jest.fn(),
      removeLetter: jest.fn(),
      getSignatories: jest.fn(),
      getHistory: jest.fn(),
      send: jest.fn(),
      act: jest.fn(),
      replace: jest.fn(),
      getBatch: jest.fn(),
      retryBatch: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('@/components/Modals/ConfirmationModal.component', () => ({
  confirmation: jest.fn(),
}));
jest.mock('@/components/EmploymentProfile/employee-select.component', () => ({
  // eslint-disable-next-line no-unused-vars
  EmployeeSelect: (props: { error?: string; onChange(id: string): void }) => (
    <div>
      <button type="button" onClick={() => props.onChange('employee-1')}>
        Pick Bola
      </button>
      {props.error}
    </div>
  ),
}));

const api = $api.letter as unknown as Record<string, jest.Mock>;
const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const administratorWith = (level: 'read' | 'write') =>
  ({
    id: 'admin-1',
    isRoot: false,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const blocks = [{ type: 'paragraph', text: 'Dear {{first_name}}' }];
const template = {
  id: 'template-1',
  kind: 'promotion',
  name: 'Promotion letter',
  blocks,
  updatedAt: '2026-03-01T12:00:00.000Z',
};
const options = {
  fields: [
    { field: 'first_name', label: 'First name' },
    { field: 'job_title', label: 'Job title' },
  ],
  starters: [{ kind: 'offer', name: 'Offer letter', blocks }],
};
const letter = {
  id: 'letter-1',
  title: 'Promotion letter',
  status: 'draft',
  source: 'written',
  employee: { id: 'employee-1', firstname: 'Bola', lastname: 'Example' },
  version: 1,
  signBy: null as string | null,
  emailFailed: false,
  createdAt: '2026-03-01T12:00:00.000Z',
  updatedAt: '2026-03-01T12:00:00.000Z',
  blocks,
  content: {
    blocks: [
      {
        type: 'paragraph',
        lines: [
          [
            { text: 'Dear ', bold: false, missing: false },
            { text: '<b>Bola</b>', bold: false, missing: false },
          ],
        ],
      },
    ],
    missing: [],
    unknownFields: [],
  },
  ready: true,
  actions: ['send'],
  signatory: null,
  order: null,
  sentAt: null,
  viewedAt: null,
  remindedOn: null,
  declineReason: null as string | null,
  signers: [] as { party: string; signedAt: string | null }[],
  canSign: false,
};
const ngozi = { id: 'admin-2', firstname: 'Ngozi', lastname: 'Admin' };
const sent = {
  ...letter,
  status: 'sent',
  ready: false,
  signBy: '2026-04-30',
  actions: ['remind', 'cancel', 'replace'],
  signatory: ngozi,
  order: 'company_first',
  content: { blocks: [], missing: [], unknownFields: [] },
};
const history = {
  versions: [
    { id: 'letter-0', version: 1, status: 'cancelled', createdAt: '' },
    { id: 'letter-1', version: 2, status: 'sent', createdAt: '' },
  ],
  events: [
    {
      version: 1,
      type: 'replaced',
      by: 'company',
      at: '2026-03-01T12:00:00.000Z',
    },
    { version: 2, type: 'sent', by: 'company', at: '2026-03-02T12:00:00.000Z' },
  ],
};

const push = jest.fn();
const at = (id?: string, query: Record<string, string> = {}) =>
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/letters',
    asPath: '/employees/letters',
    query: { ...(id ? { id } : {}), ...query },
    isReady: true,
    replace: jest.fn(),
    push,
  });
const show = (page: ReactElement, level: 'read' | 'write' = 'write') =>
  renderWithStore(page, { user, administrator: administratorWith(level) });

beforeEach(() => {
  jest.resetAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true' });
  api.getTemplates.mockResolvedValue({ data: [template] });
  api.getForLetters.mockResolvedValue([template]);
  api.getTemplate.mockResolvedValue(template);
  api.getOptions.mockResolvedValue(options);
  api.getLetters.mockResolvedValue({ data: [letter] });
  api.getLetter.mockResolvedValue(letter);
  api.getSignatories.mockResolvedValue([ngozi]);
  api.getHistory.mockResolvedValue(history);
});
afterEach(() => config.setEnv({}));

describe('lists', () => {
  it('shows letters and templates', async () => {
    at();
    show(<LettersPage />);
    expect(
      await screen.findByRole('link', { name: 'Promotion letter' }),
    ).toHaveAttribute('href', '/employees/letters/letter-1');
    expect(screen.getByText('Bola Example')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New letter' })).toBeVisible();
  });

  it('shows where each letter is, when to sign by, and a failed email', async () => {
    api.getLetters.mockResolvedValue({
      data: [
        {
          ...sent,
          id: 'letter-2',
          title: 'Offer letter',
          signBy: '2026-04-30',
          emailFailed: true,
        },
        letter,
      ],
    });
    at();
    show(<LettersPage />);
    const rowOf = async (name: string) =>
      (await screen.findByRole('link', { name })).closest(
        'tr',
      ) as HTMLTableRowElement;
    const sentRow = await rowOf('Offer letter');
    const draftRow = await rowOf('Promotion letter');
    const cellUnder = (row: HTMLTableRowElement, heading: string) =>
      row.cells[
        screen
          .getAllByRole('columnheader')
          .findIndex(({ textContent }) => textContent === heading)
      ];

    expect(cellUnder(sentRow, 'Status')).toHaveTextContent(
      /Sent, not opened yet\s*Email not sent$/,
    );
    expect(sentRow.querySelector('.status-chip--processing')).toBeTruthy();
    expect(cellUnder(sentRow, 'Sign by')).toHaveTextContent('April 30, 2026');
    expect(cellUnder(sentRow, 'Started')).toHaveTextContent('March 1, 2026');

    expect(cellUnder(draftRow, 'Status')).toHaveTextContent(/^Draft$/);
    expect(draftRow.querySelector('.status-chip--draft')).toBeTruthy();
    expect(cellUnder(draftRow, 'Sign by')).toHaveTextContent(/^$/);
    expect(cellUnder(draftRow, 'Started')).toHaveTextContent('March 1, 2026');
  });

  it('hides writing from someone who can only read', async () => {
    at();
    show(<TemplatesPage />, 'read');
    await screen.findByText('Promotion letter');
    expect(screen.queryByRole('link', { name: 'New template' })).toBeNull();
  });

  it('asks for nothing while the feature is off', () => {
    config.setEnv({});
    at();
    show(<LettersPage />);
    expect(screen.getByText('This page is not available yet.')).toBeVisible();
    expect(api.getLetters).not.toHaveBeenCalled();
  });
});

describe('one letter', () => {
  beforeEach(() => at('letter-1'));

  it('shows the filled-in letter as text, never as HTML', async () => {
    show(<LetterPage />);
    const preview = await screen.findByLabelText('Letter preview');

    expect(preview).toHaveTextContent('Dear <b>Bola</b>');
    expect(preview.querySelector('b')).toBeNull();
  });

  it('saves only this letter and shows the new preview', async () => {
    api.saveLetter.mockResolvedValue({
      ...letter,
      blocks: [{ type: 'paragraph', text: 'Hello' }],
      content: {
        ...letter.content,
        blocks: [
          {
            type: 'paragraph',
            lines: [[{ text: 'Hello', bold: false, missing: false }]],
          },
        ],
      },
    });
    show(<LetterPage />);
    const save = await screen.findByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Part 1: wording'), {
      target: { value: 'Hello' },
    });
    // the PDF would be the old wording
    expect(screen.getByRole('button', { name: 'Open PDF' })).toBeDisabled();
    fireEvent.click(save);

    await waitFor(() =>
      expect(screen.getByLabelText('Letter preview')).toHaveTextContent(
        /^Hello$/,
      ),
    );
    expect(api.saveLetter).toHaveBeenCalledWith('letter-1', {
      title: 'Promotion letter',
      blocks: [{ type: 'paragraph', text: 'Hello' }],
    });
    expect(api.saveTemplate).not.toHaveBeenCalled();
  });

  it('names what is missing', async () => {
    api.getLetter.mockResolvedValue({
      ...letter,
      ready: false,
      content: {
        ...letter.content,
        missing: [{ field: 'job_title', label: 'Job title' }],
        unknownFields: ['salry'],
      },
    });
    show(<LetterPage />);

    expect(await screen.findByText(/cannot be sent yet/)).toHaveTextContent(
      'Job title',
    );
    expect(screen.getByText(/Not a field/)).toHaveTextContent('{{salry}}');
  });

  it('keeps the typed wording when saving fails', async () => {
    api.saveLetter.mockRejectedValue(new HttpError('x', 500, {}));
    show(<LetterPage />);
    const box = await screen.findByLabelText('Part 1: wording');
    fireEvent.change(box, { target: { value: 'My words' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(api.saveLetter).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(),
    );
    expect(box).toHaveValue('My words');
  });

  it('deletes only after a yes', async () => {
    (confirmation as jest.Mock).mockResolvedValueOnce(false);
    show(<LetterPage />);
    const remove = await screen.findByRole('button', { name: 'Delete draft' });
    fireEvent.click(remove);
    await waitFor(() => expect(confirmation).toHaveBeenCalled());
    expect(api.removeLetter).not.toHaveBeenCalled();

    (confirmation as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.click(remove);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/employees/letters'),
    );
  });

  it('gives a reader the preview and no editor', async () => {
    show(<LetterPage />, 'read');
    await screen.findByLabelText('Letter preview');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByLabelText('Part 1: wording')).toBeNull();
  });
});

describe('sending a letter (M06-06)', () => {
  const onDone = jest.fn();
  const press = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

  it('cannot be sent while something is missing or not saved', async () => {
    at('letter-1');
    api.getLetter.mockResolvedValue({ ...letter, ready: false });
    show(<LetterPage />);

    expect(
      await screen.findByRole('button', { name: 'Send to sign' }),
    ).toBeDisabled();
  });

  it('needs a signatory, and has the company sign first within 14 days', async () => {
    api.send.mockResolvedValue(sent);
    renderWithStore(<SendLetterForm letterId="letter-1" onDone={onDone} />);
    await screen.findByText('Ngozi Admin');
    press('Send');
    expect(screen.getByText('Choose who signs.')).toBeInTheDocument();
    expect(api.send).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Who signs for the company?'), {
      target: { value: 'admin-2' },
    });
    press('Send');
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(sent));
    expect(api.send).toHaveBeenCalledWith('letter-1', {
      signatoryId: 'admin-2',
      order: 'company_first',
      signBy: moment().add(14, 'days').format('YYYY-MM-DD'),
    });
  });

  it('refuses a past date and explains a failure', async () => {
    api.send.mockRejectedValue(new HttpError('x', 500, {}));
    renderWithStore(<SendLetterForm letterId="letter-1" onDone={onDone} />);
    await screen.findByText('Ngozi Admin');
    fireEvent.change(screen.getByLabelText('Who signs for the company?'), {
      target: { value: 'admin-2' },
    });
    const date = screen.getByLabelText('Sign by');
    fireEvent.change(date, { target: { value: '2020-01-01' } });
    press('Send');
    expect(
      screen.getByText('Choose today or a later date.'),
    ).toBeInTheDocument();

    fireEvent.change(date, { target: { value: '2999-01-01' } });
    press('Send');
    expect(await screen.findByText('Letter not sent')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('a letter that was sent (M06-06)', () => {
  beforeEach(() => {
    at('letter-1');
    api.getLetter.mockResolvedValue(sent);
  });
  const button = (name: string) => screen.findByRole('button', { name });

  it('shows where it is, its history, and no editor', async () => {
    show(<LetterPage />);

    expect(
      await screen.findByText('Bola Example · Sent, not opened yet'),
    ).toBeVisible();
    expect(
      await screen.findByText(/Replaced with a new version/),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Version 1' })).toHaveAttribute(
      'href',
      '/employees/letters/letter-0',
    );
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send to sign' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete draft' })).toBeNull();
  });

  it('shows only the actions the server allows, and none to a reader', async () => {
    api.getLetter.mockResolvedValue({
      ...sent,
      status: 'declined',
      declineReason: 'Wrong start date',
      actions: ['replace'],
    });
    const { unmount } = show(<LetterPage />);
    await button('Replace');
    expect(screen.getByText(/Wrong start date/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cancel letter' })).toBeNull();
    unmount();

    show(<LetterPage />, 'read');
    await screen.findByText(/Wrong start date/);
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull();
  });

  it('reminds, and cancels only after a yes', async () => {
    api.act.mockResolvedValue(sent);
    show(<LetterPage />);
    fireEvent.click(await button('Send a reminder'));
    await waitFor(() =>
      expect(api.act).toHaveBeenCalledWith('letter-1', 'remind'),
    );

    (confirmation as jest.Mock).mockResolvedValueOnce(false);
    const cancel = await button('Cancel letter');
    await waitFor(() => expect(cancel).toBeEnabled());
    fireEvent.click(cancel);
    await waitFor(() => expect(confirmation).toHaveBeenCalled());
    expect(api.act).toHaveBeenCalledTimes(1);

    (confirmation as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.click(cancel);
    await waitFor(() =>
      expect(api.act).toHaveBeenLastCalledWith('letter-1', 'cancel'),
    );
  });

  it('shows where the letter is now when an action is refused', async () => {
    api.act.mockRejectedValue(new HttpError('x', 409, {}));
    show(<LetterPage />);
    const remind = await button('Send a reminder');
    api.getLetter.mockResolvedValue({ ...sent, status: 'signed', actions: [] });
    fireEvent.click(remind);

    expect(await screen.findByText('Bola Example · Signed')).toBeVisible();
  });

  it('replaces a written letter and opens the new version', async () => {
    (confirmation as jest.Mock).mockResolvedValue(true);
    api.replace.mockResolvedValue({ ...letter, id: 'letter-2', version: 2 });
    show(<LetterPage />);
    fireEvent.click(await button('Replace'));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/employees/letters/letter-2'),
    );
  });

  it('needs a PDF to replace an uploaded letter', async () => {
    const onDone = jest.fn();
    api.replace.mockResolvedValue(letter);
    renderWithStore(<ReplacePdfForm letterId="letter-1" onDone={onDone} />);
    fireEvent.click(await button('Replace'));
    expect(screen.getByText('Choose a file.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^PDF/), {
      target: {
        files: [new File(['%PDF'], 'new.pdf', { type: 'application/pdf' })],
      },
    });
    fireEvent.click(await button('Replace'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(letter));
    expect(api.replace).toHaveBeenCalledWith('letter-1', {
      filename: 'new.pdf',
      data: 'data:application/pdf;base64,JVBERg==',
    });
  });

  it('lets the named signatory sign, and says who has signed (M06-04)', async () => {
    api.getLetter.mockResolvedValue({
      ...sent,
      canSign: true,
      signers: [
        { party: 'employee', signedAt: '2026-03-03T12:00:00.000Z' },
        { party: 'company', signedAt: null },
      ],
    });
    show(<LetterPage />);

    expect(await button('Sign for the company')).toBeVisible();
    expect(screen.getByText('Signed by the employee')).toBeVisible();
    expect(screen.queryByText('Signed by the company')).toBeNull();
  });

  it('says when an email failed and sends it again', async () => {
    api.getLetter.mockResolvedValue({ ...sent, emailFailed: true });
    api.act.mockResolvedValue(sent);
    show(<LetterPage />);
    const again = await button('Send it again');
    api.getLetter.mockResolvedValue(sent);
    fireEvent.click(again);

    await waitFor(() => expect(screen.queryByText(/was not sent/)).toBeNull());
    expect(api.act).toHaveBeenCalledWith('letter-1', 'resend-email');
  });

  it('filters the list by status', async () => {
    at();
    show(<LettersPage />);
    await screen.findByRole('link', { name: 'Promotion letter' });
    fireEvent.change(screen.getByLabelText('Show'), {
      target: { value: 'declined' },
    });

    await waitFor(() =>
      expect(api.getLetters).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        status: 'declined',
      }),
    );
  });
});

describe('letters sent to many people (M06-08)', () => {
  it('opens the list with the status from the link', async () => {
    at(undefined, { status: 'draft' });
    show(<LettersPage />);
    await waitFor(() =>
      expect(api.getLetters).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        status: 'draft',
      }),
    );
    expect(screen.getByLabelText('Show')).toHaveValue('draft');
  });

  it('drops a slow answer for a list that is no longer chosen', async () => {
    let answerAll: () => void = () => undefined;
    api.getLetters.mockImplementation(({ status }) =>
      status
        ? Promise.resolve({ data: [letter] })
        : new Promise((resolve) => {
            answerAll = () =>
              resolve({ data: [{ ...sent, id: 'late', title: 'Late one' }] });
          }),
    );
    at();
    show(<LettersPage />);
    fireEvent.change(screen.getByLabelText('Show'), {
      target: { value: 'draft' },
    });
    await screen.findByRole('link', { name: 'Promotion letter' });
    await act(async () => answerAll());

    expect(screen.queryByText('Late one')).toBeNull();
    expect(screen.getByText('Promotion letter')).toBeVisible();
  });

  it('shows who was left out and why, then sends only those', async () => {
    const batch = {
      id: 'batch-1',
      title: 'Pay review',
      createdAt: '2026-03-01T10:00:00.000Z',
      signBy: '2026-03-15',
      working: false,
      total: 3,
      notSent: 1,
      byStatus: { draft: 1, cancelled: 0, signed: 1, sent: 1 },
    };
    api.getBatch.mockResolvedValue(batch);
    api.retryBatch.mockResolvedValue(batch);
    api.getLetters.mockResolvedValue({
      data: [{ ...letter, notSentReason: 'fill in the job title' }],
    });
    at('batch-1');
    show(<LetterBatchPage />);

    expect(await screen.findByText(/1 of 2 signed/)).toBeVisible();
    expect(screen.getByText('Not sent: fill in the job title')).toBeVisible();
    expect(api.getLetters).toHaveBeenLastCalledWith(
      expect.objectContaining({ batchId: 'batch-1', status: 'draft' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send 1 letter' }));
    await waitFor(() => expect(api.retryBatch).toHaveBeenCalledWith('batch-1'));
    await waitFor(() =>
      expect(api.getBatch.mock.calls.length).toBeGreaterThan(1),
    );
  });
});

describe('one template', () => {
  it('starts from our wording and saves a new template', async () => {
    at('new');
    show(<TemplatePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Use: Offer letter' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));

    await waitFor(() =>
      expect(api.saveTemplate).toHaveBeenCalledWith(
        { kind: 'offer', name: 'Offer letter', blocks },
        undefined,
      ),
    );
    expect(api.getTemplate).not.toHaveBeenCalled();
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it('changes the template in the address, and explains a failure', async () => {
    at('template-1');
    api.saveTemplate.mockRejectedValue(new HttpError('Try later.', 500, {}));
    show(<TemplatePage />);
    fireEvent.change(await screen.findByLabelText('Name'), {
      target: { value: 'Promotion 2027' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));

    expect(await screen.findByText('Template not saved')).toBeInTheDocument();
    expect(api.saveTemplate).toHaveBeenCalledWith(
      { kind: 'promotion', name: 'Promotion 2027', blocks },
      'template-1',
    );
    expect(screen.getByLabelText('Name')).toHaveValue('Promotion 2027');
  });
});

describe('the editor', () => {
  let latest: LetterBlock[];
  const Harness = () => {
    const [value, setValue] = useState<LetterBlock[]>([
      { type: 'heading', text: 'One' },
      { type: 'list', items: ['a', 'b'] },
    ]);
    latest = value;

    return (
      <LetterEditor
        blocks={value}
        fields={options.fields}
        onChange={setValue}
      />
    );
  };

  it('inserts a field, edits a list by line, moves, adds and removes', () => {
    renderWithStore(<Harness />);
    const box = screen.getByLabelText('Part 1: wording') as HTMLTextAreaElement;
    box.setSelectionRange(0, 0);
    fireEvent.change(screen.getByLabelText('Part 1: insert a field'), {
      target: { value: 'job_title' },
    });
    expect(latest[0]).toEqual({ type: 'heading', text: '{{job_title}}One' });

    fireEvent.change(screen.getByLabelText(/^Part 2: wording/), {
      target: { value: 'a\nb\nc' },
    });
    expect(latest[1]).toEqual({ type: 'list', items: ['a', 'b', 'c'] });

    fireEvent.click(screen.getByLabelText('Part 2: move up'));
    expect(latest.map(({ type }) => type)).toEqual(['list', 'heading']);
    fireEvent.click(screen.getByRole('button', { name: 'Add a part' }));
    fireEvent.click(screen.getByLabelText('Part 1: remove'));
    expect(latest.map(({ type }) => type)).toEqual(['heading', 'paragraph']);
  });
});

describe('new letter', () => {
  const onDone = jest.fn();
  beforeEach(() => at());
  const submit = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  it('starts from a template for the chosen employee', async () => {
    api.start.mockResolvedValue(letter);
    renderWithStore(<NewLetterForm onDone={onDone} />);
    const select = await screen.findByLabelText('Template');
    await within(select).findByText('Promotion letter');
    submit();
    expect(screen.getByText('Choose a template.')).toBeInTheDocument();
    expect(api.start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Pick Bola' }));
    fireEvent.change(select, { target: { value: 'template-1' } });
    submit();
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(letter));
    expect(api.start).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      templateId: 'template-1',
    });
  });

  it('uploads a finished PDF and refuses anything else', async () => {
    api.upload.mockResolvedValue(letter);
    renderWithStore(<NewLetterForm onDone={onDone} />);
    await screen.findByText('Promotion letter');
    fireEvent.click(screen.getByRole('button', { name: 'Pick Bola' }));
    fireEvent.click(screen.getByLabelText('A finished PDF'));
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Offer' },
    });
    const choose = (type: string) =>
      fireEvent.change(screen.getByLabelText(/^PDF/), {
        target: { files: [new File(['%PDF'], 'offer.pdf', { type })] },
      });
    choose('image/png');
    submit();
    expect(screen.getByText('Choose a PDF file.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove offer.pdf' }));
    choose('application/pdf');
    submit();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.upload).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      title: 'Offer',
      filename: 'offer.pdf',
      data: 'data:application/pdf;base64,JVBERg==',
    });
  });
});
