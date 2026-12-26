import { act, fireEvent, render, screen } from '@testing-library/react';
import { config } from './config';
import { saveTheme, THEME_KEY, themeScript, useTheme } from './theme';
import { ThemeChoice } from '@/components/Theme/theme-choice.component';

const Page = ({ path, ready = true }: { path: string; ready?: boolean }) => {
  useTheme(path, ready);

  return null;
};
const theme = () => document.documentElement.getAttribute('data-theme');
const switchOn = () =>
  config.setEnv({ NEXT_PUBLIC_FEATURE_DARK_THEME: 'true' });

// a device that can change between light and dark while the page is open
let deviceDark = false;
let listeners: (() => void)[] = [];
const setDevice = (dark: boolean) => {
  deviceDark = dark;
  act(() => listeners.forEach((listener) => listener()));
};

beforeEach(() => {
  deviceDark = false;
  listeners = [];
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('dark') && deviceDark;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.push(listener),
    removeEventListener: (_: string, listener: () => void) =>
      (listeners = listeners.filter((l) => l !== listener)),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  config.setEnv({});
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

it('changes nothing while the switch is off, even on a dark device', () => {
  deviceDark = true;
  localStorage.setItem(THEME_KEY, 'dark');
  render(<Page path="/overview" />);

  expect(theme()).toBeNull();
});

it('follows the device by default, live', () => {
  switchOn();
  render(<Page path="/overview" />);
  expect(theme()).toBe('light');

  setDevice(true);
  expect(theme()).toBe('dark');

  setDevice(false);
  expect(theme()).toBe('light');
});

it('keeps a picked theme whatever the device does', () => {
  switchOn();
  render(<Page path="/payroll/[id]" />);

  act(() => saveTheme('dark'));
  expect(theme()).toBe('dark');
  expect(localStorage.getItem(THEME_KEY)).toBe('dark');

  setDevice(false);
  expect(theme()).toBe('dark');

  act(() => saveTheme('light'));
  setDevice(true);
  expect(theme()).toBe('light');
});

it.each(['/speak-up', '/employees/onboarding', '/time-tracking/reports'])(
  'covers %s',
  (path) => {
    switchOn();
    localStorage.setItem(THEME_KEY, 'dark');
    render(<Page path={path} />);

    expect(theme()).toBe('dark');
  },
);

it('remembers the choice for the next visit and the next log-in', () => {
  switchOn();
  localStorage.setItem(THEME_KEY, 'dark');
  render(<Page path="/login" />);

  expect(theme()).toBe('dark');
});

it('leaves the public website to its own theme', () => {
  switchOn();
  localStorage.setItem(THEME_KEY, 'dark');
  const { rerender } = render(<Page path="/overview" />);
  expect(theme()).toBe('dark');

  rerender(<Page path="/pricing" />);
  expect(theme()).toBeNull();
});

it('keeps the theme the page opened with while the settings load', () => {
  switchOn();
  localStorage.setItem(THEME_KEY, 'dark');
  document.documentElement.setAttribute('data-theme', 'dark');
  const { rerender } = render(<Page path="/overview" ready={false} />);
  expect(theme()).toBe('dark');

  rerender(<Page path="/overview" />);
  expect(theme()).toBe('dark');
});

describe('the script that runs before the page is drawn', () => {
  const run = (path: string) => {
    window.history.pushState({}, '', path);
    new Function(themeScript())();
  };

  afterEach(() => window.history.pushState({}, '', '/'));

  it('opens a dashboard page dark when dark was picked', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run('/employees');

    expect(theme()).toBe('dark');
  });

  it('opens dark on a dark device when nothing was picked', () => {
    deviceDark = true;
    run('/overview');

    expect(theme()).toBe('dark');
  });

  it('opens light when light was picked on a dark device', () => {
    deviceDark = true;
    localStorage.setItem(THEME_KEY, 'light');
    run('/overview');

    expect(theme()).toBe('light');
  });

  it('does not touch the public website', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run('/pricing');

    expect(theme()).toBeNull();
  });
});

describe('the choice on Profile', () => {
  it('is not shown while the switch is off', () => {
    render(<ThemeChoice />);

    expect(screen.queryByText('Theme')).toBeNull();
  });

  it('offers Light, Dark and Same as device, with Same as device first picked', () => {
    switchOn();
    render(<ThemeChoice />);

    expect(screen.getByLabelText('Light')).not.toBeChecked();
    expect(screen.getByLabelText('Dark')).not.toBeChecked();
    expect(screen.getByLabelText('Same as device')).toBeChecked();
  });

  it('saves the choice and switches the page at once', () => {
    switchOn();
    render(
      <>
        <Page path="/profile" />
        <ThemeChoice />
      </>,
    );

    fireEvent.click(screen.getByLabelText('Dark'));

    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(theme()).toBe('dark');
    expect(screen.getByLabelText('Dark')).toBeChecked();
  });
});
