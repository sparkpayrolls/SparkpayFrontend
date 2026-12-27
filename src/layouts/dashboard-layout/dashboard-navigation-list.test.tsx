import { fireEvent, render, screen, within } from '@testing-library/react';
import { NextRouter, useRouter } from 'next/router';
import { SparkIcon } from '@/components/Icon/spark-icon.component';
import { Administrator, HrModules, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { OpenModules, releasedHrModules } from 'src/helpers/hr-modules';
import { renderWithStore } from '../../../test/render-with-store';
import { NavList, navListItems } from './dashboard-navigation-list';

jest.mock('src/api', () => ({ $api: {} }));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const EVERY_MODULE = {
  NEXT_PUBLIC_FEATURE_APPROVALS: 'true',
  NEXT_PUBLIC_FEATURE_ASK_HR: 'true',
  NEXT_PUBLIC_FEATURE_LEAVE: 'true',
  NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true',
  NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true',
  NEXT_PUBLIC_FEATURE_CLAIMS: 'true',
  NEXT_PUBLIC_FEATURE_STAFF_LOANS: 'true',
  NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true',
  NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
  NEXT_PUBLIC_FEATURE_EXITS: 'true',
};
const ALL_ON = {
  approvals: true,
  askHr: true,
  leave: true,
  speakUp: true,
  timeTracker: true,
  claims: true,
  loans: true,
  documents: true,
  onboarding: true,
};
const show = (
  pathname: string,
  open: HrModules | null | undefined,
  group = 'Employee',
) => {
  (useRouter as jest.Mock).mockReturnValue({ pathname });
  return renderWithStore(
    <OpenModules.Provider value={open}>
      <NavList />
    </OpenModules.Provider>,
    {
      user: { id: 'u1' } as User,
      administrator: {
        id: 'a1',
        isRoot: false,
        role: { name: 'HR', permissions: [{ group, level: 'read' }] },
      } as unknown as Administrator,
    },
  );
};
const heading = () => screen.getByRole('button', { name: /^HR Suite/ });

describe('the menu', () => {
  beforeEach(() => {
    localStorage.clear();
    config.setEnv(EVERY_MODULE);
  });
  afterEach(() => config.setEnv({}));

  it('gives every item its own icon, in each look', () => {
    const items = [
      ...navListItems({} as NextRouter, null),
      ...releasedHrModules(),
    ];
    const unique = (drawings: string[]) => new Set(drawings).size;

    expect(items.length).toBe(16);
    expect(
      unique(items.map(({ Icon }) => render(<Icon />).container.innerHTML)),
    ).toBe(16);
    expect(
      unique(
        items.map(
          ({ icon }) => render(<SparkIcon name={icon} />).container.innerHTML,
        ),
      ),
    ).toBe(16);
  });

  it('keeps the HR features under one heading that opens and closes', () => {
    const { unmount } = show('/overview', ALL_ON);
    expect(heading()).toHaveAttribute('aria-expanded', 'false');
    // it breathes, like the one on Remittance Payments
    expect(within(heading()).getByText('NEW')).toHaveClass('animate-pulse');
    expect(screen.queryByRole('link', { name: 'Ask HR' })).toBeNull();
    fireEvent.click(heading());

    const suite = screen.getByRole('list', { name: 'HR Suite' });
    expect(
      within(suite)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Approvals', '/approvals'],
      ['Ask HR', '/ask-hr'],
      ['Leave', '/leave'],
      ['Speak Up', '/speak-up'],
      ['Time Tracking', '/time-tracking'],
      ['Claims', '/claims'],
      ['Documents', '/employees/documents'],
      ['Onboarding', '/employees/onboarding'],
      ['Leaving', '/employees/exits'],
    ]);
    unmount();

    // as it was left, on the next page
    show('/payroll', ALL_ON);
    expect(heading()).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens on an HR page, and marks only where you are', () => {
    show('/employees/letters/[id]', ALL_ON);
    expect(screen.getByRole('link', { name: 'Documents' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Employees' })).not.toHaveClass(
      'active',
    );

    fireEvent.click(heading());
    expect(heading()).toHaveClass('active');
  });

  it('ends with what employees see, with an icon of its own (L-05)', () => {
    config.setEnv({ ...EVERY_MODULE, NEXT_PUBLIC_FEATURE_STAFF_VIEW: 'true' });
    show('/hr-suite/employees-see', ALL_ON);
    const link = screen.getByRole('link', { name: 'What employees see' });

    expect(link).toHaveAttribute('aria-current', 'page');
    const icons = Array.from(
      document.querySelectorAll('li a svg'),
      ({ innerHTML }) => innerHTML,
    );
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('shows Staff Loans only to people who can see payroll', () => {
    const { unmount } = show('/staff-loans', ALL_ON, 'Payroll');
    const suite = screen.getByRole('list', { name: 'HR Suite' });
    expect(
      within(suite)
        .getAllByRole('link')
        .map(({ textContent }) => textContent),
    ).toEqual(['Staff Loans']);
    unmount();

    // not switched on: nothing, as the page to ask for it is not theirs
    show('/payroll', {}, 'Payroll');
    expect(screen.queryByText('HR Suite')).toBeNull();
  });

  it('is one link for a company with none of it', () => {
    show('/overview', {});
    expect(screen.queryByRole('button', { name: /^HR Suite/ })).toBeNull();
    expect(screen.getByRole('link', { name: /^HR Suite/ })).toHaveAttribute(
      'href',
      '/hr-suite',
    );
  });

  it('shows what a company has, and the way to the rest', () => {
    show('/ask-hr', { askHr: true });
    const suite = screen.getByRole('list', { name: 'HR Suite' });
    expect(
      within(suite)
        .getAllByRole('link')
        .map(({ textContent }) => textContent),
    ).toEqual(['Ask HR', 'Add more']);
  });

  it('shows everything when nobody could say what is on', () => {
    show('/ask-hr', null);
    expect(screen.getByRole('link', { name: 'Leaving' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add more' })).toBeNull();
  });

  it('hides what we have not released, and all of it from other roles', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_ASK_HR: 'true' });
    const { unmount } = show('/ask-hr', ALL_ON);
    expect(screen.getByRole('link', { name: 'Ask HR' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Approvals' })).toBeNull();
    unmount();

    const other = show('/payroll', ALL_ON, 'Payroll');
    expect(screen.queryByText('HR Suite')).toBeNull();
    other.unmount();

    config.setEnv({});
    show('/employees', ALL_ON);
    expect(screen.queryByText('HR Suite')).toBeNull();
    expect(screen.getByRole('link', { name: 'Employees' })).toHaveClass(
      'active',
    );
  });
});
