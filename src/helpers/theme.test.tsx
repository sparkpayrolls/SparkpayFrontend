import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeSetting } from '@/components/ThemeSetting/theme-setting.component';
import { ThemeSwitch } from '@/components/ThemeSwitch/theme-switch.component';
import { chartColors, chartTheme } from './chart-colors';
import { config } from './config';
import {
  saveTheme,
  savedTheme,
  themeScript,
  useIsDark,
  useTheme,
} from './theme';

const root = document.documentElement;
const Page = ({ path = '/overview', ready = true }) => {
  useTheme(path, ready);

  return <p>{useIsDark() ? 'drawn dark' : 'drawn light'}</p>;
};
const switchOn = () =>
  config.setEnv({ NEXT_PUBLIC_FEATURE_DARK_THEME: 'true' });
/** A device in dark or light, which can change its mind. */
const device = (matches: boolean) => {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  };
  window.matchMedia = jest.fn(() => query) as never;

  return (next: boolean) => {
    query.matches = next;
    act(() => listeners.forEach((listener) => listener()));
  };
};

beforeEach(() => {
  device(false);
  switchOn();
});
afterEach(() => {
  config.setEnv({});
  localStorage.clear();
  delete root.dataset.theme;
});

it('stays light, with no setting, while the switch is off', () => {
  config.setEnv({});
  localStorage.setItem('sparkpay-theme', 'dark');
  device(true);
  const { container } = render(<ThemeSetting />);
  const top = render(<ThemeSwitch />);
  render(<Page />);

  expect(root.dataset.theme).toBeUndefined();
  expect(container.innerHTML).toBe('');
  expect(top.container.innerHTML).toBe('');
});

it('follows the device until someone chooses, and as it changes', () => {
  const setDevice = device(true);
  render(<Page />);
  expect(root.dataset.theme).toBe('dark');

  setDevice(false);
  expect(root.dataset.theme).toBe('light');
});

it('remembers the choice on this device, whatever the device says', () => {
  const setDevice = device(false);
  render(
    <>
      <Page />
      <ThemeSetting />
    </>,
  );
  expect(
    (screen.getByLabelText('Same as device') as HTMLInputElement).checked,
  ).toBe(true);

  fireEvent.click(screen.getByLabelText('Dark'));
  expect(root.dataset.theme).toBe('dark');
  expect(savedTheme()).toBe('dark');
  expect(screen.getByText('drawn dark')).toBeTruthy();

  setDevice(false);
  expect(root.dataset.theme).toBe('dark');
});

// V-18: Light and Dark in the top bar, the same choice as in Profile
describe('the switch in the top bar', () => {
  const pressed = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed');

  it('shows what the device shows until someone picks', () => {
    device(true);
    render(
      <>
        <Page />
        <ThemeSwitch />
      </>,
    );

    expect(pressed('Dark')).toBe('true');
    expect(pressed('Light')).toBe('false');
    expect(savedTheme()).toBe('device');
  });

  it('changes the whole page at once, and Profile with it', () => {
    render(
      <>
        <Page />
        <ThemeSwitch />
        <ThemeSetting />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(root.dataset.theme).toBe('dark');
    expect(savedTheme()).toBe('dark');
    expect(screen.getByText('drawn dark')).toBeTruthy();
    expect((screen.getByLabelText('Dark') as HTMLInputElement).checked).toBe(
      true,
    );

    fireEvent.click(screen.getByLabelText('Same as device'));
    expect(root.dataset.theme).toBe('light');
    expect(pressed('Light')).toBe('true');
  });
});

it('leaves the public website alone', () => {
  saveTheme('dark');
  const { rerender } = render(<Page />);
  expect(root.dataset.theme).toBe('dark');

  rerender(<Page path="/pricing" />);
  expect(root.dataset.theme).toBeUndefined();
});

describe('before the first paint', () => {
  const run = (path: string) => {
    window.history.pushState({}, '', path);
    // eslint-disable-next-line no-eval
    window.eval(themeScript(true));

    return root.dataset.theme;
  };

  it('is dark at once on a dashboard page when that is the choice', () => {
    saveTheme('dark');
    expect(run('/employees/123')).toBe('dark');
  });

  it('follows the device after a first visit', () => {
    saveTheme('device');
    device(true);
    expect(run('/overview')).toBe('dark');
  });

  it.each([
    ['on the public website', 'dark', '/'],
    ['for someone who chose light', 'light', '/overview'],
  ] as const)('does nothing %s', (_, choice, path) => {
    saveTheme(choice);
    device(true);
    expect(run(path)).toBeUndefined();
  });

  it('follows the device on a first visit', () => {
    device(true);
    expect(run('/overview')).toBe('dark');
  });

  it('is left out while the switch is off', () => {
    expect(themeScript(false)).toBe('');
  });
});

it('draws charts in colors that show on dark', () => {
  const light = chartColors();
  root.dataset.theme = 'dark';

  expect(chartColors().line).not.toBe(light.line);
  expect(new Set(chartColors().slices).size).toBe(6);
  expect(chartTheme().styleSheet).toHaveProperty('axisLabelFillColor');
});
