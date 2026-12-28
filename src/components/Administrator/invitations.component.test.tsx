import { fireEvent, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { notifyError } from 'src/helpers/errors/notify-error';
import { renderWithStore } from '../../../test/render-with-store';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { Invitations } from './invitations.component';

jest.mock('src/api', () => ({
  $api: {
    admin: {
      getInvitations: jest.fn(),
      deleteInvitation: jest.fn(),
      withdrawInvitation: jest.fn(),
      sendInvitationAgain: jest.fn(),
    },
  },
}));
jest.mock('src/helpers/errors/notify-error');
jest.mock('../Modals/ConfirmationModal.component');
jest.mock('../KebabMenu/KebabMenu.component', () => ({
  KebabMenu: ({
    items,
  }: {
    items: { value: string; action?(): unknown }[];
  }) => (
    <>
      {items.map((item) => (
        <button key={item.value} onClick={item.action}>
          {item.value}
        </button>
      ))}
    </>
  ),
}));

const admin = ($api.admin as unknown) as Record<string, jest.Mock>;
const refused = { isAxiosError: true, response: { status: 500, data: {} } };
const show = async (status: string) => {
  admin.getInvitations.mockResolvedValue({
    data: [{ id: 'invite-1', name: 'Ngozi', email: 'ngozi@test.test', status }],
    meta: { total: 1 },
  });
  renderWithStore(<Invitations />);
  await screen.findByText('ngozi@test.test');
};

describe('Invitations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (confirmation as jest.Mock).mockResolvedValue(true);
  });

  it('puts the invitation back and says so when a delete fails', async () => {
    admin.deleteInvitation.mockRejectedValue(refused);
    await show('Withdrawn');

    fireEvent.click(screen.getByText('Delete'));

    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(
        refused,
        'Invitation not deleted',
      ),
    );
    expect(screen.getByText('ngozi@test.test')).toBeInTheDocument();
  });

  it('still shows it as pending when a withdrawal fails', async () => {
    admin.withdrawInvitation.mockRejectedValue(refused);
    await show('Pending');

    fireEvent.click(screen.getByText('Withdraw'));

    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith(
        refused,
        'Invitation not withdrawn',
      ),
    );
    expect(screen.getByText('Withdraw')).toBeInTheDocument();
  });

  it('sends a pending invitation again', async () => {
    admin.sendInvitationAgain.mockResolvedValue(undefined);
    await show('Pending');

    fireEvent.click(screen.getByText('Send again'));

    await waitFor(() =>
      expect(admin.sendInvitationAgain).toHaveBeenCalledWith('invite-1'),
    );
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('does not offer it once the invitation is answered', async () => {
    await show('Accepted');

    expect(screen.queryByText('Send again')).not.toBeInTheDocument();
  });

  it('takes it off the list when the delete works', async () => {
    admin.deleteInvitation.mockResolvedValue(undefined);
    await show('Withdrawn');

    fireEvent.click(screen.getByText('Delete'));

    await waitFor(() =>
      expect(screen.queryByText('ngozi@test.test')).not.toBeInTheDocument(),
    );
    expect(notifyError).not.toHaveBeenCalled();
  });
});
