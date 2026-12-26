import { fireEvent, render, screen } from '@testing-library/react';
import { config } from 'src/helpers/config';
import { isFeatureOn } from 'src/helpers/features';
import { hasLookTabs } from 'src/helpers/new-look';
import { saveLook } from 'src/helpers/saved-look';
import { LookTabs } from './look-tabs.component';

const tabsOn = () => config.setEnv({ NEXT_PUBLIC_FEATURE_LOOK_TABS: 'true' });
const tab = (name: string) => screen.getByRole('button', { name });

afterEach(() => {
  config.setEnv({});
  window.localStorage.clear();
});

it('starts on Legacy, then switches to Modern and back', () => {
  tabsOn();
  const reload = jest.fn();
  const { rerender } = render(<LookTabs reload={reload} />);
  expect(tab('Legacy').getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(tab('Modern'));
  expect(reload).toHaveBeenCalledTimes(1);
  expect(isFeatureOn('newLook')).toBe(true);

  rerender(<LookTabs reload={reload} />);
  expect(tab('Modern').getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(tab('Legacy'));
  expect(isFeatureOn('newLook')).toBe(false);
});

it('ignores a click on the look already showing', () => {
  tabsOn();
  const reload = jest.fn();
  render(<LookTabs reload={reload} />);
  fireEvent.click(tab('Legacy'));

  expect(reload).not.toHaveBeenCalled();
});

it('ignores a saved look where the tabs are off, as on the live website', () => {
  saveLook('modern');
  config.setEnv({});

  expect(isFeatureOn('newLook')).toBe(false);
  expect(hasLookTabs('/overview')).toBe(false);
});

it('stays off the public website', () => {
  tabsOn();

  expect(hasLookTabs('/overview')).toBe(true);
  expect(hasLookTabs('/')).toBe(false);
});
