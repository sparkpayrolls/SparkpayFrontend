import {
  AdminManagementSvg,
  AuditTrailSvg,
  DashboardSvg,
  EmployeeSvg,
  HrBillsSvg,
  HrSuiteSvg,
  MoreHrSvg,
  OrganizationSettingsSvg,
  PayrollSvg,
  RemittancePaymentsSvg,
  StaffViewSvg,
  // RemittancesSvg,
  TransactionsSvg,
} from '@/components/svg';
import {
  IAllowedPermissions,
  IDashboardNavigationListItem,
} from '@/components/types';
import { SparkIcon } from '@/components/Icon/spark-icon.component';
import { Glyph } from '@/components/Onboarding/onboarding-frame.component';
import classNames from 'classnames';
import Link from 'next/link';
import { NextRouter, useRouter } from 'next/router';
import { Fragment, PropsWithChildren, useContext, useState } from 'react';
import { Administrator } from 'src/api/types';
import withPermission from 'src/helpers/HOC/withPermission';
import { useAppSelector } from 'src/redux/hooks';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useHasHrBills } from 'src/helpers/hooks/use-hr-bills.hook';
import {
  HR_BILLS_PATH,
  HR_SUITE_PATH,
  hrModuleFor,
  HrModuleInfo,
  hrModulesFor,
  OpenModules,
  releasedHrModules,
  STAFF_VIEW_PATH,
} from 'src/helpers/hr-modules';

type INavIcon = Pick<IDashboardNavigationListItem, 'Icon' | 'icon'>;

const NavIcon = ({ Icon, icon }: INavIcon) =>
  isFeatureOn('newLook') ? <SparkIcon name={icon} /> : <Icon />;

type INavBadge = NonNullable<IDashboardNavigationListItem['badge']>;

const NavBadge = ({ text, color = 'red' }: INavBadge) => (
  <span
    className={classNames(
      'dashboard-navigation__badge absolute -top-[50%] -right-2 p-0.5 text-[10px] font-bold text-white rounded-[2px] shadow-sm animate-pulse leading-none',
      {
        'bg-red-500': color === 'red',
        'bg-blue-500': color === 'blue',
        'bg-green-500': color === 'green',
        'bg-yellow-500': color === 'yellow',
        'bg-purple-500': color === 'purple',
      },
    )}
  >
    {text}
  </span>
);

export const DashboardNavigationListItem = (
  props: IDashboardNavigationListItem,
) => {
  const className = classNames('dashboard-navigation__link', {
    active: new RegExp(props.match, 'gi').test(props.router.pathname),
  });

  return (
    <li className="dashboard-navigation__list-item">
      <Link href={props.href}>
        <a className={className}>
          <div className="flex items-center">
            <NavIcon {...props} />
          </div>

          <div className="relative w-full">
            <span>{props.title}</span>
            {props.badge && <NavBadge {...props.badge} />}
          </div>
        </a>
      </Link>
    </li>
  );
};

export const navListItems = (
  router: NextRouter,
  administrator: Administrator | null,
): (IDashboardNavigationListItem & { permissions: IAllowedPermissions })[] => [
  {
    Icon: DashboardSvg,
    icon: 'layout-dashboard',
    href: '/overview',
    match: '^\\/(overview|$)',
    router,
    title: 'Overview',
    permissions: [['Overview', 'read']],
  },
  {
    Icon: OrganizationSettingsSvg,
    icon: 'building',
    href: '/organisations',
    match: '/organisations',
    router,
    title: administrator ? 'Organisation' : 'Organisations',
    permissions: administrator ? [['Company', 'read']] : [],
  },
  {
    Icon: EmployeeSvg,
    icon: 'users',
    href: '/employees',
    // the HR Suite has some of its pages under here
    match: '^\\/employees(?!\\/(documents|letters|onboarding|exits)(\\/|$))',
    router,
    title: 'Employees',
    permissions: [['Employee', 'read']],
  },
  {
    Icon: PayrollSvg,
    icon: 'receipt-2',
    href: '/payroll',
    match: '/payroll',
    router,
    title: 'Payroll',
    permissions: [['Payroll', 'read']],
  },
  {
    Icon: RemittancePaymentsSvg,
    icon: 'building-bank',
    href: '/remittance-payments',
    match: '/remittance-payment',
    router,
    title: 'Remittance\xa0Payments',
    permissions: [['Company', 'read']],
    badge: {
      text: 'NEW',
      color: 'red',
    },
  },
  {
    Icon: TransactionsSvg,
    icon: 'arrows-exchange',
    href: '/transactions',
    match: '/transactions',
    router,
    title: 'Transactions',
    permissions: [['Transaction', 'read']],
  },
  {
    Icon: AdminManagementSvg,
    icon: 'user-cog',
    href: '/administrators',
    match: '/administrators',
    router,
    title: 'Admin\xa0Management',
    permissions: [['Administrator', 'read']],
  },
  // {
  //   Icon: RemittancesSvg,
  //   href: '/remittances',
  //   match: '/remittances',
  //   router,
  //   title: 'Remittances',
  //   permissions: [['Remittance', 'read']],
  // },
  {
    Icon: AuditTrailSvg,
    icon: 'shield-check',
    href: '/audit',
    match: '/audit',
    router,
    title: 'Audit\xa0Trail',
    permissions: [['AuditTrail', 'read']],
  },
];

const NEW: INavBadge = { text: 'NEW', color: 'red' };

const OPEN_KEY = 'sparkpay-hr-suite';

/** Open on an HR page, or as this person last left it. */
const startsOpen = (isHere: boolean) => {
  try {
    const left = localStorage.getItem(OPEN_KEY);

    return left ? left === 'open' : isHere;
  } catch {
    return isHere;
  }
};

const HrSuiteLink = ({
  href,
  isHere,
  badge,
  children,
  ...icon
}: PropsWithChildren<
  INavIcon & { href: string; isHere: boolean; badge?: INavBadge }
>) => (
  <Link href={href}>
    <a
      className={classNames('dashboard-navigation__link', { active: isHere })}
      aria-current={isHere ? 'page' : undefined}
    >
      <div className="flex items-center">
        <NavIcon {...icon} />
      </div>
      <div className="relative w-full">
        <span>{children}</span>
        {badge && <NavBadge {...badge} />}
      </div>
    </a>
  </Link>
);

/**
 * Every HR feature, under one heading that opens and closes. A company with
 * none of them gets one link, to read about them and ask for access.
 */
export const HrSuiteNav = () => {
  const { pathname } = useRouter();
  const open = useContext(OpenModules);
  const here = hrModuleFor(pathname);
  const onSuitePage = pathname === HR_SUITE_PATH;
  const onStaffView = pathname === STAFF_VIEW_PATH;
  const onBills = pathname === HR_BILLS_PATH;
  const hasBills = useHasHrBills();
  const [expanded, setExpanded] = useState(() =>
    startsOpen(!!here || onSuitePage || onStaffView || onBills),
  );
  const administrator = useAppSelector((state) => state.administrator);
  // the page about the whole suite is for those who see employees
  const seesSuite = Util.canActivate([['Employee', 'read']], administrator);
  const released = hrModulesFor(administrator);
  const modules = released.filter(({ key }) => open === null || open?.[key]);
  const suite = { Icon: HrSuiteSvg, icon: 'briefcase' as const };

  // only here for bills, and there are none
  if (!released.length && !hasBills) return null;

  if (open && !modules.length && !hasBills) {
    if (!seesSuite) return null;

    return (
      <li className="dashboard-navigation__list-item">
        <HrSuiteLink
          {...suite}
          badge={NEW}
          href={HR_SUITE_PATH}
          isHere={onSuitePage || !!here}
        >
          HR Suite
        </HrSuiteLink>
      </li>
    );
  }

  const toggle = () => {
    setExpanded(!expanded);
    try {
      localStorage.setItem(OPEN_KEY, expanded ? 'closed' : 'open');
    } catch {
      // it still opens and closes; it is only not remembered
    }
  };

  return (
    <li className="dashboard-navigation__list-item">
      <button
        type="button"
        className={classNames(
          'dashboard-navigation__link dashboard-navigation__toggle',
          // closed, the heading says where you are
          { active: !expanded && (!!here || onSuitePage || onStaffView || onBills) },
        )}
        aria-expanded={expanded}
        onClick={toggle}
      >
        <div className="flex items-center">
          <NavIcon {...suite} />
        </div>
        <div className="relative w-full">
          <span>HR Suite</span>
          <NavBadge {...NEW} />
        </div>
        <Glyph name={expanded ? 'up' : 'down'} />
      </button>
      {expanded && (
        <ul className="dashboard-navigation__sub" aria-label="HR Suite">
          {modules.map((hrModule: HrModuleInfo) => (
            <li key={hrModule.href}>
              <HrSuiteLink {...hrModule} isHere={hrModule === here}>
                {hrModule.title}
              </HrSuiteLink>
            </li>
          ))}
          {seesSuite && isFeatureOn('staffView') && (
            <li>
              <HrSuiteLink
                Icon={StaffViewSvg}
                icon="eye"
                href={STAFF_VIEW_PATH}
                isHere={onStaffView}
              >
                What employees see
              </HrSuiteLink>
            </li>
          )}
          {hasBills && (
            <li>
              <HrSuiteLink
                Icon={HrBillsSvg}
                icon="file-invoice"
                href={HR_BILLS_PATH}
                isHere={onBills}
              >
                Bills
              </HrSuiteLink>
            </li>
          )}
          {open && seesSuite && modules.length < released.length && (
            <li>
              <HrSuiteLink
                Icon={MoreHrSvg}
                icon="circle-plus"
                href={HR_SUITE_PATH}
                isHere={onSuitePage}
              >
                Add more
              </HrSuiteLink>
            </li>
          )}
        </ul>
      )}
    </li>
  );
};

export const NavList = () => {
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  // bills are for people who see payroll, who may have no HR page at all
  const hasSuite =
    hrModulesFor(administrator).length > 0 ||
    (releasedHrModules().length > 0 &&
      Util.canActivate([['Payroll', 'read']], administrator));

  return (
    <ul className="dashboard-navigation__list">
      {navListItems(router, administrator).map((item) => {
        const Comp = withPermission(
          DashboardNavigationListItem,
          ...item.permissions,
        );
        return (
          <Fragment key={item.href}>
            <Comp {...item} />
            {item.href === '/employees' && hasSuite && <HrSuiteNav />}
          </Fragment>
        );
      })}
    </ul>
  );
};
