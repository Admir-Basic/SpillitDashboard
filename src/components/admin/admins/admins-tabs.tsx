'use client';

import { History, UserCog } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AdminAccounts } from './admin-accounts';
import { AuditLog } from './audit-log';

export function AdminsTabs() {
  return (
    <Tabs defaultValue="accounts" className="gap-5">
      <TabsList className="h-10 rounded-pill bg-surface-alt p-1">
        <TabsTrigger value="accounts" className="rounded-pill px-4">
          <UserCog aria-hidden />
          Accounts
        </TabsTrigger>
        <TabsTrigger value="audit" className="rounded-pill px-4">
          <History aria-hidden />
          Audit log
        </TabsTrigger>
      </TabsList>
      <TabsContent value="accounts">
        <AdminAccounts />
      </TabsContent>
      <TabsContent value="audit">
        <AuditLog />
      </TabsContent>
    </Tabs>
  );
}
