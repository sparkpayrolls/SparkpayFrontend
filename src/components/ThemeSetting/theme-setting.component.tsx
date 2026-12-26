import { Radio } from 'antd';
import { useState } from 'react';
import { isFeatureOn } from 'src/helpers/features';
import { saveTheme, savedTheme, ThemeChoice } from 'src/helpers/theme';

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'device', label: 'Same as device' },
];

/** T-02: Light, Dark or Same as device, remembered in this browser. */
export const ThemeSetting = () => {
  const [choice, setChoice] = useState(savedTheme);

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
        onChange={({ target }) => {
          setChoice(target.value);
          saveTheme(target.value);
        }}
      />
    </section>
  );
};
