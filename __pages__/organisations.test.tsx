import { render, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useAppSelector } from 'src/redux/hooks';
import Organisations from '../pages/organisations';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/redux/hooks', () => ({ useAppSelector: jest.fn() }));
jest.mock('@/components/Organization/organisations-page', () => ({
  OrganisationPage: () => <p>organisations and invitations</p>,
}));
jest.mock('@/components/Organization/single-organisation-page', () => ({
  OrganisationDetail: () => <p>my company</p>,
}));

const open = (administrator: unknown, query: Record<string, string>) => {
  (useAppSelector as jest.Mock).mockReturnValue(administrator);
  (useRouter as jest.Mock).mockReturnValue({ query });
  render(<Organisations />);
};

describe('organisations page', () => {
  it('opens an emailed invite for someone who already runs a company', () => {
    open({ id: 'a1' }, { tab: 'invitations', action: 'accept' });

    expect(screen.getByText('organisations and invitations')).toBeTruthy();
  });

  it('otherwise shows them their company', () => {
    open({ id: 'a1' }, {});

    expect(screen.getByText('my company')).toBeTruthy();
  });
});
