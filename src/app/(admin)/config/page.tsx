import type { Metadata } from 'next';

import { ConfigEditor } from '@/components/admin/config/config-editor';
import { PageHeader } from '@/components/admin/page-header';

export const metadata: Metadata = { title: 'App config' };

export default function ConfigPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="App config"
        description="Coin prices, rewards, limits, premium perks, store products, ads, feature flags and the minimum app version — the values behind GET /v1/config. Overrides are stored per section; untouched values follow the built-in defaults."
      />
      <ConfigEditor />
    </div>
  );
}
