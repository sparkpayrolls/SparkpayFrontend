import { render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { StrictMode } from 'react';
import { $api } from 'src/api';
import InvitationTab from './invitation-tab';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/redux/hooks', () => ({ useAppDispatch: () => jest.fn() }));
jest.mock('src/redux/slices/companies/companies.slice', () => ({
  refreshCompanies: jest.fn(),
}));
jest.mock('src/api', () => ({
  $api: {
    admin: {
      getInvites: jest.fn().mockResolvedValue({ data: [], meta: { total: 0 } }),
      acceptInvitation: jest.fn().mockResolvedValue({}),
      rejectInvitation: jest.fn().mockResolvedValue({}),
    },
  },
}));

describe('opening an emailed invite', () => {
  it('answers it once, even when the page renders again', async () => {
    const open = () => {
      // a new router object on each render, like Next gives
      (useRouter as jest.Mock).mockImplementation(() => ({
        isReady: true,
        pathname: '/organisations',
        query: { tab: 'invitations', action: 'accept', inviteToken: 'CODE1' },
        push: jest.fn(),
      }));
      return (
        <StrictMode>
          <InvitationTab />
        </StrictMode>
      );
    };
    const { rerender } = render(open());
    rerender(open());

    await waitFor(() => expect($api.admin.getInvites).toHaveBeenCalled());
    expect($api.admin.acceptInvitation).toHaveBeenCalledTimes(1);
    expect($api.admin.acceptInvitation).toHaveBeenCalledWith('CODE1');
    expect($api.admin.rejectInvitation).not.toHaveBeenCalled();
  });
});

it('lists an old invite whose company and role were deleted', async () => {
  (useRouter as jest.Mock).mockReturnValue({ isReady: true, query: {} });
  ($api.admin.getInvites as jest.Mock).mockResolvedValueOnce({
    data: [{ id: 'i1', company: null, role: null, status: 'Accepted' }],
    meta: { total: 1 },
  });
  render(<InvitationTab />);

  expect(await screen.findByText('Accepted')).toBeInTheDocument();
});

it('sends people to their email to answer an invite', async () => {
  (useRouter as jest.Mock).mockReturnValue({ isReady: true, query: {} });
  ($api.admin.getInvites as jest.Mock).mockResolvedValueOnce({
    data: [{ id: 'i1', company: null, role: null, status: 'Pending' }],
    meta: { total: 1 },
  });
  render(<InvitationTab />);

  expect(
    await screen.findByText('Open the link in your email to answer'),
  ).toBeInTheDocument();
  expect(screen.queryByText('Accept')).toBeNull();
});
