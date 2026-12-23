'use client';

import { Ban, Flag, ThumbsDown } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdmin } from '@/hooks/use-admin';
import { BannedWords } from './banned-words';
import { ReportsQueue } from './reports-queue';
import { WorstQuestions } from './worst-questions';

export function ModerationTabs() {
  const { can } = useAdmin();
  // The banned-words endpoints allow ADMIN, CONTENT and SUPPORT (they are part of moderation).
  const canEditWords = can(['ADMIN', 'CONTENT', 'SUPPORT']);

  return (
    <Tabs defaultValue="reports" className="gap-5">
      <TabsList className="h-10 rounded-pill bg-surface-alt p-1">
        <TabsTrigger value="reports" className="rounded-pill px-4">
          <Flag aria-hidden />
          Reports
        </TabsTrigger>
        <TabsTrigger value="worst" className="rounded-pill px-4">
          <ThumbsDown aria-hidden />
          Worst questions
        </TabsTrigger>
        {canEditWords ? (
          <TabsTrigger value="words" className="rounded-pill px-4">
            <Ban aria-hidden />
            Banned words
          </TabsTrigger>
        ) : null}
      </TabsList>
      <TabsContent value="reports">
        <ReportsQueue />
      </TabsContent>
      <TabsContent value="worst">
        <WorstQuestions />
      </TabsContent>
      {canEditWords ? (
        <TabsContent value="words">
          <BannedWords />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
