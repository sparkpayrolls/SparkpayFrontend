import { isFeatureOn } from 'src/helpers/features';
import { Look, saveLook } from 'src/helpers/saved-look';

const LOOKS: { look: Look; label: string }[] = [
  { look: 'legacy', label: 'Legacy' },
  { look: 'modern', label: 'Modern' },
];

/** V-15: lets testers switch between the old and the new look on staging. */
export const LookTabs = ({
  // charts and icons read the look as they draw, so start the page afresh
  reload = () => window.location.reload(),
}: {
  reload?: () => void;
}) => {
  const current: Look = isFeatureOn('newLook') ? 'modern' : 'legacy';

  return (
    <div className="look-tabs" role="group" aria-label="Choose a look">
      {LOOKS.map(({ look, label }) => (
        <button
          key={look}
          type="button"
          className="look-tabs__tab"
          aria-pressed={look === current}
          onClick={() => {
            if (look === current) return;
            saveLook(look);
            reload();
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
};
