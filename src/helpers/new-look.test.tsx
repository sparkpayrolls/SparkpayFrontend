import { readdirSync } from 'fs';
import { render } from '@testing-library/react';
import { config } from './config';
import { DASHBOARD_PAGES, useNewLook } from './new-look';

const Page = ({ path, ready = true }: { path: string; ready?: boolean }) => {
  useNewLook(path, ready);

  return null;
};
const isOn = () => document.documentElement.classList.contains('new-look');
const switchOn = () => config.setEnv({ NEXT_PUBLIC_FEATURE_NEW_LOOK: 'true' });

afterEach(() => config.setEnv({}));

it('changes nothing while the switch is off', () => {
  render(<Page path="/overview" />);

  expect(isOn()).toBe(false);
  expect(document.querySelector('link[href*="Plus+Jakarta"]')).toBeNull();
});

it('covers dashboard pages and leaves with them', () => {
  switchOn();
  const { rerender } = render(<Page path="/employees/[id]" />);
  expect(isOn()).toBe(true);

  expect(document.querySelectorAll('link[href*="family=Karla"]')).toHaveLength(
    1,
  );

  rerender(<Page path="/" />);
  expect(isOn()).toBe(false);
});

it.each(['/login', '/create-account', '/reset-password', '/speak-up'])(
  'covers %s',
  (path) => {
    switchOn();
    render(<Page path={path} />);

    expect(isOn()).toBe(true);
  },
);

it.each(['/', '/pricing', '/book-a-demo', '/payroll-guide'])(
  'leaves %s as it is',
  (path) => {
    switchOn();
    render(<Page path={path} />);

    expect(isOn()).toBe(false);
  },
);

it('waits for the settings to load', () => {
  switchOn();
  render(<Page path="/overview" ready={false} />);

  expect(isOn()).toBe(false);
});

// Claims and Leave were once left out, so they stayed light in the dark theme.
it('knows every page as either dashboard or public website', () => {
  const PUBLIC = [
    'about-us',
    'book-a-demo',
    'features',
    'legal',
    'privacy-policy',
    'request-access',
    'request-received',
    'terms&conditions',
  ];
  const folders = readdirSync('pages', { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'api')
    .map((entry) => entry.name);

  expect(folders.filter((name) => !DASHBOARD_PAGES.test(`/${name}`))).toEqual(
    PUBLIC,
  );
});
