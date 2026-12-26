import { render, screen } from '@testing-library/react';
import { StatusChip } from '@/components/StatusChip/status-chip.component';

describe('StatusChip', () => {
  it('shows its own words when given, and keeps the color of the status', () => {
    const { container } = render(
      <StatusChip status="pending" label="Waiting" />,
    );
    expect(screen.getByText('Waiting')).toBeTruthy();
    expect(screen.queryByText('pending')).toBeNull();
    expect(container.querySelector('.status-chip--pending')).toBeTruthy();
  });

  it('shows the status itself when it has no words of its own', () => {
    render(<StatusChip status="completed" />);
    expect(screen.getByText('completed')).toBeTruthy();
  });
});
