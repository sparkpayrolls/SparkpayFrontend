import { render, screen } from '@testing-library/react';
import { Landing } from './Landing.component';

describe('Landing', () => {
  it('shows the main heading', () => {
    render(<Landing />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Payroll for the modern workforce.',
      }),
    ).toBeInTheDocument();
  });
});
