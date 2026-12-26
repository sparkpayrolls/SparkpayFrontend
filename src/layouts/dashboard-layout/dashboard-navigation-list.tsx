import {
  AdminManagementSvg,
  ApprovalsSvg,
  AskHrSvg,
  AuditTrailSvg,
  DashboardSvg,
  EmployeeSvg,
  LeaveSvg,
  OrganizationSettingsSvg,
  PayrollSvg,
  RemittancePaymentsSvg,
  // RemittancesSvg,
  SpeakUpSvg,
  TimeTrackingSvg,
  TransactionsSvg,
} from '@/components/svg';
import {
  IAllowedPermissions,
  IDashboardNavigationListItem,
} from '@/components/types';
import { Icon } from '@/components/Icon/icon.component';
import classNames from 'classnames';
import Link from 'next/link';
import { NextRouter, useRouter } from 'next/router';
import { Administrator } from 'src/api/types';
import withPermission from 'src/helpers/HOC/withPermission';
import { useAppSelector } from 'src/redux/hooks';
import { isFeatureOn } from 'src/helpers/features';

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
            {isFeatureOn('newLook') ? (
              <Icon name={props.icon} />
            ) : (
              <props.Icon />
            )}
          </div>

          <div className="relative w-full">
            <span>{props.title}</span>
            {props.badge && (
              <span
                className={classNames(
                  'absolute -top-[50%] -right-2 p-0.5 text-[10px] font-bold text-white rounded-[2px] shadow-sm animate-pulse leading-none',
                  {
                    'bg-red-500':
                      props.badge.color === 'red' || !props.badge.color,
                    'bg-blue-500': props.badge.color === 'blue',
                    'bg-green-500': props.badge.color === 'green',
                    'bg-yellow-500': props.badge.color === 'yellow',
                    'bg-purple-500': props.badge.color === 'purple',
                  },
                )}
              >
                {props.badge.text}
              </span>
            )}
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
    match: '(\\/overview|^\\/$)',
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
    match: '/employees',
    router,
    title: 'Employees',
    permissions: [['Employee', 'read']],
  },
  // F-04: hidden unless the Approvals switch is on
  ...(isFeatureOn('approvals')
    ? [
        {
          Icon: ApprovalsSvg,
          icon: 'circle-check' as const,
          href: '/approvals',
          match: '/approvals',
          router,
          title: 'Approvals',
          permissions: [['Employee', 'read']] as IAllowedPermissions,
        },
      ]
    : []),
  // M12-01: hidden unless the Ask HR switch is on
  ...(isFeatureOn('askHr')
    ? [
        {
          Icon: AskHrSvg,
          icon: 'message-circle' as const,
          href: '/ask-hr',
          match: '/ask-hr',
          router,
          title: 'Ask HR',
          permissions: [['Employee', 'read']] as IAllowedPermissions,
        },
      ]
    : []),
  // M04-01: hidden unless the Leave switch is on
  ...(isFeatureOn('leave')
    ? [
        {
          Icon: LeaveSvg,
          icon: 'calendar-event' as const,
          href: '/leave/policies',
          match: '/leave',
          router,
          title: 'Leave policies',
          permissions: [['Employee', 'read']] as IAllowedPermissions,
        },
      ]
    : []),
  // M12-02: hidden unless the Speak up switch is on
  ...(isFeatureOn('speakUp')
    ? [
        {
          Icon: SpeakUpSvg,
          icon: 'speakerphone' as const,
          href: '/speak-up',
          match: '/speak-up',
          router,
          title: 'Speak up',
          permissions: [['Employee', 'read']] as IAllowedPermissions,
        },
      ]
    : []),
  // M05-07: hidden unless the Time tracking switch is on
  ...(isFeatureOn('timeTracking')
    ? [
        {
          Icon: TimeTrackingSvg,
          icon: 'clock' as const,
          href: '/time-tracking',
          match: '/time-tracking',
          router,
          title: 'Time tracking',
          permissions: [['Employee', 'read']] as IAllowedPermissions,
        },
      ]
    : []),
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

export const NavList = () => {
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);

  return (
    <ul className="dashboard-navigation__list">
      {navListItems(router, administrator).map((item) => {
        const Comp = withPermission(
          DashboardNavigationListItem,
          ...item.permissions,
        );
        return <Comp key={item.href} {...item} />;
      })}
    </ul>
  );
};
