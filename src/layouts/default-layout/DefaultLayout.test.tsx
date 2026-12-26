import { render, screen } from '@testing-library/react';
import DefaultLayout from './DefaultLayout';

describe('DefaultLayout', () => {
  it('shows the page content between the header and the footer', () => {
    render(
      <DefaultLayout>
        <p>Page content</p>
      </DefaultLayout>,
    );

    expect(screen.getByText('Page content')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('links to login and to booking a demo', () => {
    render(<DefaultLayout />);

    expect(screen.getByRole('link', { name: 'Log In' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByRole('link', { name: 'Book a demo' })).toHaveAttribute(
      'href',
      '/book-a-demo',
    );
  });
});
