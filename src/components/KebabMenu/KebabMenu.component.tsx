import { LookIcon } from '@/components/Icon/look-icon.component';
import { Dropdown } from 'antd';
import { RowMenu, Switch } from '@/components/Controls';
import classNames from 'classnames';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState, useCallback, useRef, useEffect } from 'react';
import { Company } from 'src/api/types';
import { ImageLoader } from 'src/layouts/dashboard-layout/DashBoardLayout';
import { Identity } from '../Identity/identity.component';
import { SelectInputSVG } from '../Input/seletct-input';
import { IOrganizationMenu, IProfileMenu } from '../types';

export type IKebabItem = { value: string; action?(): any; href?: string };
export type IKebabMenu = {
  items: IKebabItem[];
  // eslint-disable-next-line no-undef
  icon?(): JSX.Element;
};

/** Words that remove something: these go last, in red. */
const REMOVES = /^(delete|remove|deactivate|cancel)\b/i;

/**
 * V-19: the shared three-dot menu. Each item does what it did before: its
 * action, then its link when it has one. Delete goes last and is red.
 */
export const KebabMenu = (props: IKebabMenu) => {
  const { items, icon: Icon } = props;
  const router = useRouter();

  if (!Icon) {
    return (
      <RowMenu
        label="More actions"
        items={items.map((item, i) => ({
          key: `kebabmenu-${i}`,
          label: item.value,
          danger: REMOVES.test(item.value),
          onSelect: () => {
            item.action && item.action();
            if (item.href && item.href !== '#') router.push(item.href);
          },
        }))}
      />
    );
  }

  // a card with its own drawn trigger keeps it
  const menu = (
    <ul className="kebabmenu__dropdown">
      {items.map((item, i) => {
        return (
          <li onClick={item.action} key={`kebabmenu-${i}`}>
            <Link href={item.href || '#'}>
              <a>{item.value}</a>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Dropdown trigger={['click']} overlay={menu}>
      <button
        className="kebabmenu__trigger"
        onClick={(e) => e.preventDefault()}
      >
        <Icon />
      </button>
    </Dropdown>
  );
};

export const OrganizationsMenu = ({
  companies,
  onSelect,
  loading,
  administrator,
}: IOrganizationMenu) => {
  const [isActive, setIsActive] = useState(false);
  const [id] = useState(
    `organization-menu-${Math.ceil(Math.random() * 10000000)}`,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  const dropDownClassNames = classNames('organization-menu__dropdown', {
    'organization-menu__dropdown--active': isActive,
  });

  const handleClick = useCallback(() => {
    setIsActive(!isActive);
  }, [setIsActive, isActive]);

  useEffect(() => {
    const element = menuRef.current;

    if (element) {
      const handleClickOutside = (event: MouseEvent) => {
        // @ts-ignore
        if (!event?.target?.closest(`#${element?.id}`)) {
          setIsActive(false);
        }
      };
      window.addEventListener('click', handleClickOutside);

      return function unmount() {
        window.removeEventListener('click', handleClickOutside);
      };
    }
  }, [menuRef]);

  if (!companies.length) {
    return null;
  }

  const [selected] = companies.filter(
    (company) => company.id === administrator?.id,
  );
  const selectedCompany = selected?.company as Company;

  return (
    <div className="organization-menu" ref={menuRef} id={id}>
      <div className="organization-menu__trigger" onClick={handleClick}>
        <Identity
          name={selectedCompany?.name || 'Select Organisation'}
          initial={selectedCompany?.name?.charAt(0)}
          image={selectedCompany?.logo}
          type="reverse"
        />

        <button className="organization-menu__trigger__drop-svg">
          <LookIcon
            name="chevron-down"
            size={18}
          />
        </button>
      </div>

      <ul className={dropDownClassNames}>
        <li className="organization-menu__dropdown__section">
          <span className="organization-menu__dropdown__section__title">
            My Organisation List
          </span>
          <span className="organization-menu__dropdown__section__subtitle">
            Select one at a time to go live
          </span>
        </li>
        {companies.map((a) => {
          const company = a.company as Company;
          const selected = a.id === administrator?.id;
          return (
            <li key={company?.id} className="organization-menu__dropdown__item">
              <Identity
                name={company?.name}
                initial={company?.name?.charAt(0)}
                image={company?.logo}
              />

              <Switch
                label={`Use ${company?.name || 'this organisation'}`}
                disabled={loading === company?.id || (!!loading && selected)}
                checked={selected}
                onChange={() => onSelect(a, () => setIsActive(false))}
                className="organization-menu__dropdown__item__switch"
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const ProfileMenu = (props: IProfileMenu) => {
  const [isActive, setIsActive] = useState(false);
  const [id] = useState(
    `organization-menu-${Math.ceil(Math.random() * 10000000)}`,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  const dropDownClassNames = classNames('profile-menu__dropdown', {
    'profile-menu__dropdown--active': isActive,
  });
  const sevClassNames = classNames('profile-menu__trigger__drop-svg', {
    'profile-menu__trigger__drop-svg--active': isActive,
  });

  const handleClick = useCallback(() => {
    setIsActive(!isActive);
  }, [setIsActive, isActive]);

  useEffect(() => {
    const element = menuRef.current;

    if (element) {
      const handleClickOutside = (event: MouseEvent) => {
        // @ts-ignore
        if (!event?.target?.closest(`#${element?.id}`)) {
          setIsActive(false);
        }
      };
      window.addEventListener('click', handleClickOutside);

      return function unmount() {
        window.removeEventListener('click', handleClickOutside);
      };
    }
  }, [menuRef]);

  return (
    <div className="profile-menu" ref={menuRef} id={id}>
      <div className="profile-menu__trigger" onClick={handleClick}>
        {props.avatar && (
          <div className="profile-menu__trigger__image">
            <ImageLoader
              src={props.avatar}
              width={36}
              height={36}
              alt="avatar"
            />
          </div>
        )}
        {!props.avatar && (
          <div className="profile-menu__trigger__initial">
            {props.name.charAt(0)}
          </div>
        )}

        <div className="profile-menu__trigger__identity">
          <p className="profile-menu__trigger__identity__name">{props.name}</p>
          <p className="profile-menu__trigger__identity__role">{props.role}</p>
        </div>

        <button className={sevClassNames}>
          <SelectInputSVG />
        </button>
      </div>

      <ul className={dropDownClassNames}>
        {props.actions.map((action) => {
          return (
            <li
              className="profile-menu__dropdown__item"
              // by name, so a link never turns into another as items arrive
              key={`${id}-${action.name}`}
            >
              <Link href={action.href || '#'}>
                <a
                  onClick={() => {
                    if (action.action) {
                      action.action(() => setIsActive(false));
                    }
                  }}
                >
                  {action.name}
                </a>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

