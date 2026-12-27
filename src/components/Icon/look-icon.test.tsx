import { render } from '@testing-library/react';
import { LookIcon } from './look-icon.component';

it('draws the icon in the spot it is given', () => {
  const { container } = render(<LookIcon name="trash" className="spot" />);

  expect(container.querySelector('.look-icon.spot svg')).toBeTruthy();
});
