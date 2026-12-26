import { PropsWithChildren, ReactNode, Ref } from 'react';
import { HrDocument } from 'src/api/types';
import { Options } from '../AskHr/options.component';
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
  <PageFrame
    back={{ href: '/employees', label: 'Employees' }}
    title="Documents"
    tabs={DOCUMENT_TABS}
    tab={tab}
    action={action}
  >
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

export const HrFilter = ({
  label,
  all,
  value,
  options,
  onChange,
}: IHrFilter) => (
  <label className="hr-filter">
    {label}
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value || undefined)}
    >
      <option value="">{all}</option>
      <Options options={options} />
    </select>
  </label>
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

type IHrFile = {
  id: string;
  label: string;
  hint: string;
  accept: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
  // eslint-disable-next-line no-unused-vars
  onChange(file: File | null): void;
};

export const HrFile = ({
  id,
  label,
  hint,
  accept,
  error,
  inputRef,
  onChange,
}: IHrFile) => (
  <div className="hr-file">
    <label htmlFor={id}>{label}</label>
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={accept}
      aria-invalid={!!error}
      aria-describedby={`${id}_hint ${id}_error`}
      onChange={(e) => onChange(e.target.files?.[0] || null)}
    />
    <p id={`${id}_hint`}>{hint}</p>
    <p id={`${id}_error`} className="onboarding-problem">
      {error}
    </p>
  </div>
);
