import { useRouter } from 'next/router';
import { PropsWithChildren } from 'react';
import {
  canOpenHrModule,
  hrModuleFor,
  OpenModules,
  hrModulesFor,
} from 'src/helpers/hr-modules';
import { useOpenModules } from 'src/helpers/hooks/use-open-modules.hook';
import DashboardLayout from 'src/layouts/dashboard-layout/DashBoardLayout';
import { useAppSelector } from 'src/redux/hooks';
import { NotInPlan } from './not-in-plan.component';

/**
 * Shows what a module does, and how to get it, in place of every page of a
 * module the organisation has not bought (B-04). It sits above the page, so a
 * closed page never loads and direct links are covered too. The server
 * refuses closed modules itself: this only explains it.
 */
export const ModuleGate = ({ children }: PropsWithChildren<unknown>) => {
  const { pathname } = useRouter();
  const { user, administrator } = useAppSelector((state) => state);
  // anyone else is left to the page, which sends them where they belong
  const signedIn = !!user?.emailVerified && !!administrator;
  const here = signedIn ? hrModuleFor(pathname) : undefined;
  const hrModule =
    here && canOpenHrModule(here, administrator) ? here : undefined;
  const open = useOpenModules(
    administrator?.company?.id,
    signedIn && hrModulesFor(administrator).length ? pathname : undefined,
  );
  const isOpen = !hrModule || open === null || open?.[hrModule.key];

  return (
    // the menu reads it too, so it is asked for once
    <OpenModules.Provider value={open}>
      {isOpen ? (
        children
      ) : (
        <DashboardLayout pageTitle={hrModule.title} loading={!open}>
          {open && (
            <NotInPlan
              // another module's page asks for that module
              key={hrModule.key}
              feature={hrModule.key}
              title={hrModule.title}
              description={hrModule.description}
            />
          )}
        </DashboardLayout>
      )}
    </OpenModules.Provider>
  );
};
