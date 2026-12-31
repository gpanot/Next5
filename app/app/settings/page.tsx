'use client';

import { AppPage } from '../../../src/components/app/shell/AppShell';
import { useWorkspace } from '../../../src/components/app/shell/WorkspaceProvider';
import { FacesSection } from '../../../src/components/app/settings/FacesSection';
import { DangerZoneCard } from '../../../src/components/app/settings/DangerZoneCard';
import { IntegrationsCard } from '../../../src/components/app/settings/IntegrationsCard';
import { LogoutCard } from '../../../src/components/app/settings/LogoutCard';
import { SettingsForm } from '../../../src/components/app/settings/SettingsForm';

export default function SettingsPage() {
  const { me, refresh } = useWorkspace();
  const workspace = me?.workspace;
  return (
    <AppPage title="Settings" studioSwitcher>
      {me && workspace && <SettingsForm key={workspace.id} me={{ ...me, workspace }} onSaved={refresh} />}
      {workspace?.product === 'brand' && <FacesSection key={`faces-${workspace.id}`} />}
      {workspace && <IntegrationsCard key={`integrations-${workspace.id}`} product={workspace.product} />}
      <LogoutCard />
      <DangerZoneCard />
    </AppPage>
  );
}
