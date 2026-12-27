import { fireEvent, render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { MockupPaye } from '@/components/marketing/mockups/product-mockups.component';
import ContactPage from '../pages/contact';
import IncomeTaxPage from '../pages/features/income-tax';
import { contactMailto } from 'src/helpers/contact-mailto';

jest.mock('@/components/marketing/marketing-layout.component', () => ({
  MarketingLayout: ({ children }: { children: ReactNode }) => (
    <main>{children}</main>
  ),
}));

describe('contact page', () => {
  it('puts the whole message in an email to support', () => {
    const link = contactMailto({
      name: 'Ada & Co',
      size: '11–50 employees',
      message: 'Can we move in March?\nThanks',
    });
    const url = new URL(link);

    expect(url.pathname).toBe('support@sparkpayhq.com');
    expect(url.searchParams.get('subject')).toBe(
      'Question about SparkPay from Ada & Co',
    );
    expect(url.searchParams.get('body')).toBe(
      'Can we move in March?\nThanks\n\nAda & Co\nCompany size: 11–50 employees',
    );
  });

  it('never says a message was sent', () => {
    // jsdom cannot open an email app, and says so
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<ContactPage />);
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Ada' },
    });
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'Hello' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: 'Open in my email app' }).closest('form')!,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      'Your email app should open',
    );
    expect(screen.queryByText(/be in touch/)).toBeNull();
  });
});

describe('income tax page', () => {
  it('adds up, and is marked as a sample', () => {
    render(<IncomeTaxPage />);

    expect(850_000 - 89_250 - 119_435).toBe(641_315);
    ['89,250', '641,315'].forEach((amount) =>
      expect(screen.getByText(amount)).toBeInTheDocument(),
    );
    expect(screen.getByText(/not tax advice/)).toBeInTheDocument();
    expect(screen.queryByText(/consolidated relief/i)).toBeNull();
  });

  it('shows the same tax for the same salary in the picture', () => {
    render(<MockupPaye />);

    expect(screen.getByText('119,435')).toBeInTheDocument();
  });
});
