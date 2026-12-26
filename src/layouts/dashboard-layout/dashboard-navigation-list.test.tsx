import { render } from '@testing-library/react';
import { NextRouter } from 'next/router';
import { config } from 'src/helpers/config';
import { navListItems } from './dashboard-navigation-list';

jest.mock('src/api', () => ({ $api: {} }));

it('gives every menu item its own icon', () => {
  config.setEnv({
    NEXT_PUBLIC_FEATURE_APPROVALS: 'true',
    NEXT_PUBLIC_FEATURE_ASK_HR: 'true',
    NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true',
    NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true',
  });
  const items = navListItems({} as NextRouter, null);
  const drawings = items.map(
    ({ Icon }) => render(<Icon />).container.innerHTML,
  );

  expect(items.length).toBeGreaterThanOrEqual(12);
  expect(new Set(drawings).size).toBe(items.length);
  config.setEnv({});
});
