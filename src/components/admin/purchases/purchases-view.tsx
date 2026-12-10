'use client';

import { useState } from 'react';

import { PageHeader } from '@/components/admin/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EconomyTab } from './economy-tab';
import { PeriodControls, usePeriod } from './period';
import { RevenueTab } from './revenue-tab';
import { TransactionsTab } from './transactions-tab';

type Tab = 'revenue' | 'economy' | 'transactions';

/** Purchases & economy (PLAN.md §10.5). Finance roles only — the backend enforces it too. */
export function PurchasesView() {
  const periodState = usePeriod(30);
  const [tab, setTab] = useState<Tab>('revenue');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchases"
        description="Store revenue, refunds, pack unlocks, the coin economy and every transaction. Amounts are normalised to USD by the backend."
        actions={<PeriodControls state={periodState} />}
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="gap-5">
        <TabsList className="h-10 w-fit rounded-pill bg-surface-alt p-1">
          <TabsTrigger value="revenue" className="rounded-pill px-4 data-active:bg-primary data-active:text-on-dark">
            Revenue
          </TabsTrigger>
          <TabsTrigger value="economy" className="rounded-pill px-4 data-active:bg-primary data-active:text-on-dark">
            Economy
          </TabsTrigger>
          <TabsTrigger value="transactions" className="rounded-pill px-4 data-active:bg-primary data-active:text-on-dark">
            Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="revenue">
          <RevenueTab period={periodState.period} />
        </TabsContent>
        <TabsContent value="economy">
          <EconomyTab period={periodState.period} />
        </TabsContent>
        <TabsContent value="transactions">
          <TransactionsTab period={periodState.period} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
