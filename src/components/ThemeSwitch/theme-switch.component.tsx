import classNames from 'classnames';
import { isFeatureOn } from 'src/helpers/features';
import { useIsDark, useThemeChoice } from 'src/helpers/theme';
import { Icon } from '../Icon/icon.component';

const OPTIONS = [
  { theme: 'light', label: 'Light', icon: 'sun' },
  { theme: 'dark', label: 'Dark', icon: 'moon' },
] as const;

/**
 * V-18: Light and Dark at the top of every dashboard page. Shows the theme on
 * screen, which follows the device until someone picks one. Saves to the same
 * place as the choice in Profile, so the two always agree.
 */
export const ThemeSwitch = ({ className }: { className?: string }) => {
  const dark = useIsDark();
  const [, setChoice] = useThemeChoice();

  if (!isFeatureOn('darkTheme')) return null;

  return (
    <div
      className={classNames('theme-switch', className)}
      role="group"
      aria-label="Theme"
    >
      {OPTIONS.map(({ theme, label, icon }) => (
        <button
          key={theme}
          type="button"
          className="theme-switch__option"
          aria-pressed={(theme === 'dark') === dark}
          onClick={() => setChoice(theme)}
        >
          <Icon name={icon} size={16} />
          <span className="theme-switch__label">{label}</span>
        </button>
      ))}
    </div>
  );
};
