'use client';

import { DashboardView } from '../../../src/components/app/dashboard/DashboardView';
import { BrandHomeTabs, BrandListings } from '../../../src/components/app/listings/BrandListings';
import { AppPage } from '../../../src/components/app/shell/AppShell';
import { useWorkspace } from '../../../src/components/app/shell/WorkspaceProvider';

export default function AppHomePage() {
  const { product } = useWorkspace();
  // Realtors land straight on their properties: no onboarding checklist.
  return (
    <AppPage title="Home" studioSwitcher tabs={product === 'brand' ? <BrandHomeTabs /> : undefined} wide={product === 'brand'}>
      {product === 'brand' ? <BrandListings /> : <DashboardView />}
    </AppPage>
  );
}
