interface CrashPageProps {
  onReload?: () => void;
}

const reloadPage = () => window.location.reload();

/**
 * Shown in place of a page that crashed. It uses plain elements only, because
 * a shared component may be what failed.
 */
export const CrashPage = ({ onReload = reloadPage }: CrashPageProps) => (
  <main className="crash-page">
    <div role="alert">
      <h1 className="crash-page__title">This page did not load</h1>
      <p className="crash-page__message">
        Something went wrong on our side. Reload the page to try again. If you
        were making a payment, check its status before you try again.
      </p>
    </div>
    <div className="crash-page__actions">
      <button
        type="button"
        className="button button--medium button--primary"
        onClick={onReload}
      >
        Reload page
      </button>
      {/* a full page load, so it works even if in-app navigation is broken */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="crash-page__link" href="/overview">
        Go to overview
      </a>
      <a className="crash-page__link" href="mailto:support@sparkpayhq.com">
        Contact support
      </a>
    </div>
  </main>
);
