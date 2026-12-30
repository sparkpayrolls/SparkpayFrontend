import { PropsWithChildren, ReactNode } from 'react';
import { HrDocument } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Dropdown } from '../Controls';
import {
  PageFrame,
  PageTab,
  StepsDone,
} from '../Onboarding/onboarding-frame.component';

const DOCUMENT_TABS: PageTab[] = [
  { key: 'shared', label: 'Shared', href: '/employees/documents' },
  { key: 'letters', label: 'Letters', href: '/employees/letters' },
  {
    key: 'requests',
    label: 'Requests',
    href: '/employees/documents/requests',
  },
  {
    key: 'templates',
    label: 'Templates',
    href: '/employees/letters/templates',
  },
  { key: 'progress', label: 'Progress', href: '/employees/letters/progress' },
];

/** Documents and letters are one place, with a tab for each list. */
export const DocumentsFrame = ({
  tab,
  action,
  children,
}: PropsWithChildren<{
  tab: 'shared' | 'letters' | 'requests' | 'templates' | 'progress';
  action?: ReactNode;
}>) => (
  <PageFrame title="Documents" tabs={DOCUMENT_TABS} tab={tab} action={action}>
    {children}
  </PageFrame>
);

const ASK_HR_TABS: PageTab[] = [
  { key: 'requests', label: 'Requests', href: '/ask-hr' },
  { key: 'settings', label: 'Settings', href: '/ask-hr/settings' },
];

/** Settings are for the account owner, so nobody else sees tabs. */
export const AskHrFrame = ({
  tab,
  isOwner,
  children,
}: PropsWithChildren<{ tab: 'requests' | 'settings'; isOwner: boolean }>) => (
  <PageFrame title="Ask HR" tabs={isOwner ? ASK_HR_TABS : undefined} tab={tab}>
    {children}
  </PageFrame>
);

const SPEAK_UP_TABS: PageTab[] = [
  { key: 'reports', label: 'Reports', href: '/speak-up' },
  { key: 'settings', label: 'Settings', href: '/speak-up/settings' },
];

/** Settings are for the account owner, so nobody else sees tabs. */
export const SpeakUpFrame = ({
  tab,
  isOwner,
  children,
}: PropsWithChildren<{ tab: 'reports' | 'settings'; isOwner: boolean }>) => (
  <PageFrame
    title="Speak Up"
    tabs={isOwner ? SPEAK_UP_TABS : undefined}
    tab={tab}
  >
    {children}
  </PageFrame>
);

const TIME_TABS: PageTab[] = [
  { key: 'projects', label: 'Projects', href: '/time-tracking' },
  { key: 'timesheets', label: 'Timesheets', href: '/time-tracking/timesheets' },
  { key: 'reports', label: 'Reports', href: '/time-tracking/reports' },
  { key: 'settings', label: 'Settings', href: '/time-tracking/settings' },
];

export const TimeTrackingFrame = ({
  tab,
  action,
  children,
}: PropsWithChildren<{
  tab: 'projects' | 'timesheets' | 'reports' | 'settings';
  action?: ReactNode;
}>) => (
  <PageFrame title="Time Tracking" tabs={TIME_TABS} tab={tab} action={action}>
    {children}
  </PageFrame>
);

const CLAIM_TABS: PageTab[] = [
  { key: 'claims', label: 'Claims', href: '/claims' },
  { key: 'report', label: 'Report', href: '/claims/report' },
  { key: 'types', label: 'Overtime and allowances', href: '/claims/types' },
  { key: 'categories', label: 'Expenses', href: '/claims/categories' },
  { key: 'settings', label: 'Settings', href: '/claims/settings' },
];

export const ClaimsFrame = ({
  tab,
  action,
  children,
}: PropsWithChildren<{
  tab: 'claims' | 'report' | 'types' | 'categories' | 'settings';
  action?: ReactNode;
}>) => (
  <PageFrame title="Claims" tabs={CLAIM_TABS} tab={tab} action={action}>
    {children}
  </PageFrame>
);

const LOAN_TABS: PageTab[] = [
  { key: 'loans', label: 'Loans', href: '/staff-loans' },
  { key: 'settings', label: 'Settings', href: '/staff-loans/settings' },
];

export const StaffLoansFrame = ({
  tab,
  note,
  action,
  children,
}: PropsWithChildren<{
  tab: 'loans' | 'settings';
  note?: string;
  action?: ReactNode;
}>) => (
  <PageFrame
    title="Staff Loans"
    tabs={LOAN_TABS}
    tab={tab}
    note={note}
    action={action}
  >
    {children}
  </PageFrame>
);

const LEAVE_TABS: PageTab[] = [
  { key: 'requests', label: 'Requests', href: '/leave' },
  { key: 'calendar', label: 'Calendar', href: '/leave/calendar' },
  { key: 'balances', label: 'Balances', href: '/leave/balances' },
  { key: 'policies', label: 'Policies', href: '/leave/policies' },
  // M04-14: HR administrators who can see employees
  { key: 'activity', label: 'Activity', href: '/leave/activity' },
];

export const LeaveFrame = ({
  tab,
  action,
  children,
}: PropsWithChildren<{
  tab: 'requests' | 'calendar' | 'balances' | 'policies' | 'activity';
  action?: ReactNode;
}>) => {
  const administrator = useAppSelector((state) => state.administrator);
  // the activity names people, so only for those who can see employees
  const seesActivity = Util.canActivate([['Employee', 'read']], administrator);
  const tabs = seesActivity
    ? LEAVE_TABS
    : LEAVE_TABS.filter(({ key }) => key !== 'activity');

  return (
    <PageFrame title="Leave" tabs={tabs} tab={tab} action={action}>
      {children}
    </PageFrame>
  );
};

/** A heading with its list under it. */
export const HrSection = ({
  title,
  aside,
  children,
}: PropsWithChildren<{ title: string; aside?: ReactNode }>) => (
  <section className="hr-section" aria-label={title}>
    <header>
      <h2>{title}</h2>
      {aside}
    </header>
    {children}
  </section>
);

/** Something to know or act on before the rest of the page. */
export const HrNotice = ({
  tone = 'info',
  action,
  children,
}: PropsWithChildren<{ tone?: 'info' | 'problem'; action?: ReactNode }>) => (
  <div
    className={`hr-notice is-${tone}`}
    role={tone === 'problem' ? 'alert' : 'status'}
  >
    <p>{children}</p>
    {action}
  </div>
);

type IHrFilter = {
  label: string;
  /** the words for no filter */
  all: string;
  value?: string;
  options: { value: string; label: string }[];
  // eslint-disable-next-line no-unused-vars
  onChange(value?: string): void;
};

/** A filter above a list: the shared dropdown, showing what is chosen. */
export const HrFilter = ({
  label,
  all,
  value,
  options,
  onChange,
}: IHrFilter) => (
  <div className="hr-filter">
    <Dropdown
      label={label}
      hideLabel
      value={value || ''}
      options={[{ value: '', label: all }, ...options]}
      onChange={(next) => onChange(next || undefined)}
    />
  </div>
);

/** A few numbers side by side. */
export const HrFigures = ({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) => (
  <dl className="hr-figures">
    {items.map(({ label, value }) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/** Facts about one thing, for the card beside it. Empty ones are left out. */
export const HrFacts = ({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) => (
  <dl className="onboarding-facts">
    {items
      .filter(({ value }) => !!value)
      .map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
  </dl>
);

type IHrChoice = {
  name: string;
  legend: string;
  options: { label: string; checked: boolean; onChoose(): void }[];
};

/** How many people confirmed that they read it. */
export const Confirmed = ({ document }: { document: HrDocument }) =>
  document.mustAcknowledge ? (
    <StepsDone
      done={document.completion.confirmed}
      total={document.completion.total}
    />
  ) : (
    <>Not needed</>
  );

/** One of a few, each in a box of its own. */
export const HrChoice = ({ name, legend, options }: IHrChoice) => (
  <fieldset className="hr-choices">
    <legend>{legend}</legend>
    {options.map(({ label, checked, onChoose }) => (
      <label key={label} className="hr-choice">
        <input type="radio" name={name} checked={checked} onChange={onChoose} />
        {label}
      </label>
    ))}
  </fieldset>
);
