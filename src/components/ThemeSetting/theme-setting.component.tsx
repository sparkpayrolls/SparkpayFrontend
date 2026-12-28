import { Radio } from 'antd';
import { isFeatureOn } from 'src/helpers/features';
import { ThemeChoice, useThemeChoice } from 'src/helpers/theme';

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'device', label: 'Same as device' },
];

/**
 * T-02: Light, Dark or Same as device, remembered in this browser. The switch
 * in the top bar (V-18) saves to the same place, so the two always agree.
 */
export const ThemeSetting = () => {
  const [choice, setChoice] = useThemeChoice();

  if (!isFeatureOn('darkTheme')) return null;

  return (
    <section className="user-profile__theme">
      <h3 id="theme-setting" className="user-profile__password-update-text">
        Appearance
      </h3>
      <Radio.Group
        aria-labelledby="theme-setting"
        value={choice}
        options={CHOICES}
        onChange={({ target }) => setChoice(target.value)}
      />
    </section>
  );
};
