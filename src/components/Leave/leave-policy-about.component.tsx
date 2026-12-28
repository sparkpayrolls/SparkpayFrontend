import { LeavePolicyDescription } from 'src/api/types';

/**
 * A leave policy in plain words (M04-06), exactly as employees read it in
 * their app. The server writes the words.
 */
export const LeavePolicyAbout = ({
  name,
  description,
}: {
  name: string;
  description?: LeavePolicyDescription;
}) =>
  description ? (
    <details className="leave__about">
      <summary aria-label={`How ${name} works`}>How it works</summary>
      {description.about && <p>{description.about}</p>}
      <ul>
        {description.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </details>
  ) : null;
