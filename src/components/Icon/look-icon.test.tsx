import { render, screen } from '@testing-library/react';
import { config } from 'src/helpers/config';
import { LookIcon } from './look-icon.component';

const icon = <LookIcon name="trash" className="spot" old={<i>old icon</i>} />;

afterEach(() => config.setEnv({}));

it('keeps the old drawing while the new look is off', () => {
  const { container } = render(icon);

  expect(screen.getByText('old icon')).toBeTruthy();
  expect(container.querySelector('svg')).toBeNull();
});

it('draws the new icon in the same spot in the new look', () => {
  config.setEnv({ NEXT_PUBLIC_FEATURE_NEW_LOOK: 'true' });
  const { container } = render(icon);

  expect(screen.queryByText('old icon')).toBeNull();
  expect(container.querySelector('.look-icon.spot svg')).toBeTruthy();
});
