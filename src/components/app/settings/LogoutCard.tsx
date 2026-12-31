'use client';

import { LogOut } from 'lucide-react';
import { sessionTokenStore } from '../../../lib/localStore';
import { AppButton } from '../../ui/AppButton';
import { Card, CardBody } from '../../ui/Card';

export const LogoutCard = () => (
  <Card>
    <CardBody className="flex items-center justify-between gap-4">
      <div>
        <p className="text-[16px] font-semibold text-app-ink">Log out</p>
        <p className="mt-0.5 text-[13px] text-app-muted">You can log back in anytime.</p>
      </div>
      <AppButton
        variant="secondary"
        className="shrink-0"
        iconLeft={<LogOut className="h-4 w-4" aria-hidden />}
        onClick={() => sessionTokenStore.set(null)}
      >
        Log out
      </AppButton>
    </CardBody>
  </Card>
);
