import { useEffect, useState } from 'react';
import {
  hasThemeChoice,
  savedTheme,
  saveTheme,
  THEME_CHOICES,
  ThemeChoice as Choice,
} from 'src/helpers/theme';

/** T-02: Light, Dark or Same as device. Hidden while the switch is off. */
export const ThemeChoice = () => {
  const [choice, setChoice] = useState<Choice>('device');

  // read after the first paint: the server cannot see this browser's choice
  useEffect(() => setChoice(savedTheme()), []);

  if (!hasThemeChoice()) return null;

  return (
    <fieldset className="theme-choice">
      <legend className="theme-choice__legend">Theme</legend>
      <div className="theme-choice__options">
        {THEME_CHOICES.map(({ value, label }) => (
          <label key={value} className="theme-choice__option">
            <input
              type="radio"
              name="theme"
              value={value}
              checked={choice === value}
              onChange={() => {
                setChoice(value);
                saveTheme(value);
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};
