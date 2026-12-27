import Link from 'next/link';
import { PropsWithChildren, ReactNode } from 'react';

const TABS: PageTab[] = [
  { key: 'hires', label: 'New hires', href: '/employees/onboarding' },
  {
    key: 'overview',
    label: 'Overview',
    href: '/employees/onboarding/overview',
  },
  {
    key: 'templates',
    label: 'Templates',
    href: '/employees/onboarding/templates',
  },
  {
    key: 'check-ins',
    label: 'Check-ins',
    href: '/employees/onboarding/check-ins',
  },
  {
    key: 'probation',
    label: 'Probation',
    href: '/employees/onboarding/probation',
  },
];

const GLYPHS = {
  back: 'M12.6 3.9a1.2 1.2 0 0 1 0 1.7L8.2 10l4.4 4.4a1.2 1.2 0 0 1-1.7 1.7l-5.2-5.2a1.2 1.2 0 0 1 0-1.8l5.2-5.2a1.2 1.2 0 0 1 1.7 0Z',
  up: 'M3.9 12.6a1.2 1.2 0 0 0 1.7 0L10 8.2l4.4 4.4a1.2 1.2 0 0 0 1.7-1.7l-5.2-5.2a1.2 1.2 0 0 0-1.8 0L3.9 10.9a1.2 1.2 0 0 0 0 1.7Z',
  down: 'M3.9 7.4a1.2 1.2 0 0 1 1.7 0L10 11.8l4.4-4.4a1.2 1.2 0 0 1 1.7 1.7l-5.2 5.2a1.2 1.2 0 0 1-1.8 0L3.9 9.1a1.2 1.2 0 0 1 0-1.7Z',
  remove:
    'M5 5a1.2 1.2 0 0 1 1.7 0L10 8.3 13.3 5A1.2 1.2 0 0 1 15 6.7L11.7 10l3.3 3.3a1.2 1.2 0 0 1-1.7 1.7L10 11.7 6.7 15A1.2 1.2 0 0 1 5 13.3L8.3 10 5 6.7A1.2 1.2 0 0 1 5 5Z',
};

export const Glyph = ({ name }: { name: keyof typeof GLYPHS }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <path d={GLYPHS[name]} fill="currentColor" />
  </svg>
);

/** A small button that is only a picture, so it always needs its words. */
export const GlyphButton = ({
  name,
  label,
  disabled,
  onClick,
}: {
  name: keyof typeof GLYPHS;
  label: string;
  disabled?: boolean;
  onClick(): void;
}) => (
  <button
    type="button"
    className="onboarding-glyph"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
  >
    <Glyph name={name} />
  </button>
);

export type PageTab = { key: string; label: string; href: string };

type IPageFrame = {
  /** left out on a page that opens from the menu */
  back?: { href: string; label: string };
  title: string;
  note?: ReactNode;
  /** the one main button, with a quiet one or two beside it */
  action?: ReactNode;
  /** the pages people move between, and the one they are on */
  tabs?: PageTab[];
  tab?: string;
  tabsLabel?: string;
};

/** Where you are, what you can do, and the way back: the same on each page. */
export const PageFrame = ({
  back,
  title,
  note,
  action,
  tabs,
  tab,
  tabsLabel = title,
  children,
}: PropsWithChildren<IPageFrame>) => (
  <div className="onboarding">
    {back && (
      <Link href={back.href}>
        <a className="onboarding__back">
          <Glyph name="back" />
          {back.label}
        </a>
      </Link>
    )}
    <header className="onboarding__head">
      <div>
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {action}
    </header>
    {tab && tabs && (
      <nav className="onboarding__tabs" aria-label={tabsLabel}>
        {tabs.map(({ key, label, href }) => (
          <Link key={key} href={href}>
            <a aria-current={key === tab ? 'page' : undefined}>{label}</a>
          </Link>
        ))}
      </nav>
    )}
    {children}
  </div>
);

/** The onboarding tabs, unless another section brings its own. */
export const OnboardingFrame = (props: PropsWithChildren<IPageFrame>) => (
  <PageFrame tabs={TABS} tabsLabel="Onboarding" {...props} />
);

/** A titled box. */
export const OnboardingCard = ({
  title,
  note,
  aside,
  children,
}: PropsWithChildren<{ title: string; note?: string; aside?: ReactNode }>) => (
  <section className="onboarding-card" aria-label={title}>
    <header className="onboarding-card__head">
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      {aside}
    </header>
    {children}
  </section>
);

/** How many steps are done, as a bar and in words. */
export const StepsDone = ({ done, total }: { done: number; total: number }) => (
  <span className="onboarding-progress">
    <span className="onboarding-progress__bar" aria-hidden="true">
      <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </span>
    {done} of {total}
  </span>
);
