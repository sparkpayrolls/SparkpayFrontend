/** M06-03: sharing letters and policies, and who has confirmed them. */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { ReactElement } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { ShareDocumentForm } from '@/components/HrDocument/share-document-modal.component';
import DocumentsPage from '../../pages/employees/documents';
import DocumentPage from '../../pages/employees/documents/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    hrDocument: {
      getDocuments: jest.fn(),
      getDocument: jest.fn(),
      getPeople: jest.fn(),
      share: jest.fn(),
      remind: jest.fn(),
      removeDocument: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));
jest.mock('@/components/Modals/ConfirmationModal.component', () => ({
  confirmation: jest.fn(),
}));

const api = $api.hrDocument as unknown as Record<string, jest.Mock>;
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

const policy = {
  id: 'document-1',
  kind: 'policy',
  title: 'Code of Conduct',
  mustAcknowledge: true,
  dueDate: '2027-04-30',
  sharedAt: '2026-03-01T12:00:00.000Z',
  employee: null,
  completion: { total: 3, confirmed: 1 },
};
const letter = {
  ...policy,
  id: 'document-2',
  kind: 'letter',
  title: 'Confirmation letter',
  dueDate: null,
  employee: { id: 'employee-1', firstname: 'Bola', lastname: 'Example' },
};
const details = {
  ...policy,
  teams: [
    { department: 'Finance', total: 2, confirmed: 1 },
    { department: null, total: 1, confirmed: 0 },
  ],
};
const person = {
  id: 'employee-1',
  firstname: 'Bola',
  lastname: 'Example',
  department: 'Finance',
  openedAt: null,
  acknowledgedAt: null,
};

const push = jest.fn();
const show = (page: ReactElement, level: 'read' | 'write' = 'write') =>
  renderWithStore(page, { user, administrator: administratorWith(level) });

beforeEach(() => {
  jest.clearAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true' });
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/documents',
    asPath: '/employees/documents',
    query: { id: 'document-1' },
    replace: jest.fn(),
    push,
  });
  api.getDocuments.mockResolvedValue({ data: [policy, letter] });
  api.getDocument.mockResolvedValue(details);
  api.getPeople.mockResolvedValue({ data: [person] });
});
afterEach(() => config.setEnv({}));

describe('documents list', () => {
  it('shows what was shared, with whom and how many confirmed', async () => {
    show(<DocumentsPage />);

    expect(
      await screen.findByRole('link', { name: 'Code of Conduct' }),
    ).toHaveAttribute('href', '/employees/documents/document-1');
    expect(screen.getByText('Everyone')).toBeInTheDocument();
    expect(screen.getByText('Bola Example')).toBeInTheDocument();
    expect(screen.getAllByText('1 of 3')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Share a document' }),
    ).toBeVisible();
  });

  it('says when nobody has to confirm', async () => {
    api.getDocuments.mockResolvedValue({
      data: [{ ...policy, mustAcknowledge: false }],
    });
    show(<DocumentsPage />);

    expect(await screen.findByText('Not needed')).toBeInTheDocument();
    expect(screen.queryByText('1 of 3')).toBeNull();
  });

  it('hides sharing from someone who can only read', async () => {
    show(<DocumentsPage />, 'read');
    await screen.findByText('Code of Conduct');

    expect(
      screen.queryByRole('button', { name: 'Share a document' }),
    ).toBeNull();
  });

  it('does not claim there are no documents when loading failed', async () => {
    api.getDocuments.mockRejectedValueOnce(new HttpError('x', 500, {}));
    show(<DocumentsPage />);
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('Nothing shared yet')).toBeNull();

    fireEvent.click(again);
    expect(await screen.findByText('Code of Conduct')).toBeInTheDocument();
  });

  it('asks for nothing while the feature is off', () => {
    config.setEnv({});
    show(<DocumentsPage />);

    expect(screen.getByText('This page is not available yet.')).toBeVisible();
    expect(api.getDocuments).not.toHaveBeenCalled();
  });
});

describe('one document', () => {
  it('shows departments and people, and filters by who has not confirmed', async () => {
    show(<DocumentPage />);

    expect(await screen.findByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByText('No department')).toBeInTheDocument();
    expect(await screen.findByText('Not opened yet')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Show'), {
      target: { value: 'outstanding' },
    });
    await waitFor(() =>
      expect(api.getPeople).toHaveBeenLastCalledWith('document-1', {
        page: 1,
        limit: 20,
        state: 'outstanding',
      }),
    );
  });

  it('sends reminders', async () => {
    api.remind.mockResolvedValue(2);
    show(<DocumentPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Send reminders' }),
    );

    await waitFor(() => expect(api.remind).toHaveBeenCalledWith('document-1'));
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('removes only after a yes', async () => {
    (confirmation as jest.Mock).mockResolvedValueOnce(false);
    show(<DocumentPage />);
    const remove = await screen.findByRole('button', { name: 'Remove' });
    fireEvent.click(remove);
    await waitFor(() => expect(confirmation).toHaveBeenCalledTimes(1));
    expect(api.removeDocument).not.toHaveBeenCalled();

    (confirmation as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.click(remove);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/employees/documents'),
    );
    expect(api.removeDocument).toHaveBeenCalledWith('document-1');
  });

  it('leaves only opening the file to someone who can only read', async () => {
    show(<DocumentPage />, 'read');

    expect(
      await screen.findByRole('button', { name: 'Open file' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send reminders' })).toBeNull();
  });
});

describe('share form', () => {
  const onDone = jest.fn();
  const fill = () => {
    renderWithStore(<ShareDocumentForm onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: ' Code of Conduct ' },
    });
    fireEvent.change(screen.getByLabelText(/^File/), {
      target: {
        files: [new File(['%PDF'], 'c.pdf', { type: 'application/pdf' })],
      },
    });
  };
  const submit = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));

  it('says what is missing and sends nothing', async () => {
    renderWithStore(<ShareDocumentForm onDone={onDone} />);
    submit();

    expect(await screen.findByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByText('Choose a file.')).toBeInTheDocument();
    expect(api.share).not.toHaveBeenCalled();
  });

  it('shares a policy with the file', async () => {
    api.share.mockResolvedValue(policy);
    fill();
    submit();

    await waitFor(() => expect(onDone).toHaveBeenCalledWith(policy));
    expect(api.share).toHaveBeenCalledWith({
      kind: 'policy',
      title: 'Code of Conduct',
      employeeId: undefined,
      mustAcknowledge: true,
      dueDate: undefined,
      filename: 'c.pdf',
      data: 'data:application/pdf;base64,JVBERg==',
    });
  });

  it('keeps the form and explains when sharing fails', async () => {
    api.share.mockRejectedValue(
      new HttpError('Something went wrong on our side.', 500, {}),
    );
    fill();
    submit();

    expect(await screen.findByText('Document not shared')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue(' Code of Conduct ');
    expect(onDone).not.toHaveBeenCalled();
  });
});
