import { render, screen } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { NextRouter } from 'next/router';
import { SparkIcon } from '@/components/Icon/spark-icon.component';
import { DashboardNavigationListItem } from './dashboard-navigation-list';

// V-19: the side menu as approved on 29 December 2026 (side-menu.png)
const STYLES = join(__dirname, '..', '..', 'styles');
const read = (file: string) => readFileSync(join(STYLES, file), 'utf8');
const ledger = read('new-look/_ledger.scss');
// the menu items, up to the small NEW badge
const menu = ledger.slice(ledger.indexOf('// Menu'), ledger.indexOf('&__badge'));

const item = (pathname: string) =>
  render(
    <ul>
      <DashboardNavigationListItem
        icon="receipt-2"
        href="/payroll"
        match="/payroll"
        title="Payroll"
        router={{ pathname } as NextRouter}
      />
    </ul>,
  );

describe('the side menu', () => {
  it('marks the page you are on, and only that one', () => {
    item('/payroll/[id]');
    const link = screen.getByRole('link', { name: 'Payroll' });

    expect(link).toHaveClass('active');
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('leaves the other items idle', () => {
    item('/employees');
    const link = screen.getByRole('link', { name: 'Payroll' });

    expect(link).not.toHaveClass('active');
    expect(link).not.toHaveAttribute('aria-current');
  });

  it('draws the lighter half of each staging icon at half strength', () => {
    const { container } = render(<SparkIcon name="receipt-2" />);

    expect(container.querySelector('path[opacity]')).toHaveAttribute(
      'opacity',
      '0.5',
    );
    // dark no longer changes it
    expect(read('_dark.scss')).not.toMatch(/dashboard-navigation svg path/);
  });

  it('sits on canvas with no edge line', () => {
    expect(menu).toMatch(/background: var\(--canvas\);\s+border-right: 0;/);
    expect(read('new-look/_frame.scss')).not.toMatch(/border-right/);
  });

  it('is never bold and never a white or brand block', () => {
    expect(menu).not.toMatch(/font-weight: [5-9]00/);
    expect(menu).not.toMatch(/var\(--(surface|brand|on-brand)\)/);
    expect(menu).toMatch(
      /&:hover,\s+&\.active \{\s+color: var\(--link\);\s+background: var\(--brand-wash\);\s+border-radius: 4px;\s+font-weight: 400;/,
    );
  });

  it('idles in heading words with icon-idle icons', () => {
    expect(menu).toMatch(/font-weight: 400;\s+color: var\(--heading\);/);
    expect(menu).toMatch(/> div > svg \{\s+color: var\(--icon-idle\);/);
  });

  it('changes colour over 500ms, and not at all for less motion', () => {
    expect(menu).toMatch(/color 500ms,\s+background-color 500ms/);
    expect(menu).toMatch(
      /prefers-reduced-motion: reduce\) \{\s+transition: none;/,
    );
  });

  it('keeps the design system values for the menu in light and dark', () => {
    const colors = read('core/_colors.scss');

    expect(colors).toMatch(
      /\.new-look \{\s+\.dashboard-navigation,[^{]+\{\s+--canvas: #f7f9fb;\s+--icon-idle: #b9c8d4;\s+--brand-wash: #eff6ff;/,
    );
    expect(colors).toMatch(
      /\[data-theme='dark'\] \{\s+\.dashboard-navigation,[^{]+\{\s+--canvas: #1a2033;\s+--icon-idle: #6b7898;\s+--brand-wash: #1b2a55;/,
    );
  });
});
