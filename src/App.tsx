import { useCallback, useEffect, useState } from 'react';
import { UserGuideModal } from '@/components/guide/UserGuideModal';
import { AppShell } from '@/components/layout/AppShell';
import { ToastBanner } from '@/components/ui/ToastBanner';
import type { ToastMessage } from '@/components/ui/ToastBanner';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { CourtsPage } from '@/features/courts/CourtsPage';
import { HistoryPage } from '@/features/history/HistoryPage';
import { MembersPage } from '@/features/members/MembersPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { useClubStore } from '@/hooks/useClubStore';
import type { ActionResult } from '@/hooks/useClubStore';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { NavTabId } from '@/types';

const VALID_TABS: readonly NavTabId[] = ['courts', 'members', 'history', 'settings'] as const;

function sanitizeTab(parsed: unknown): NavTabId {
  if (typeof parsed === 'string' && (VALID_TABS as readonly string[]).includes(parsed)) {
    return parsed as NavTabId;
  }
  return 'courts';
}

export function App() {
  const store = useClubStore();
  const [activeTab, setActiveTab] = useLocalStorage<NavTabId>(STORAGE_KEYS.ACTIVE_TAB, 'courts', {
    migrate: sanitizeTab,
  });
  const [welcomeDismissed, setWelcomeDismissed] = useLocalStorage<boolean>(
    STORAGE_KEYS.WELCOME_DISMISSED,
    false,
  );
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const handleNotify = useCallback((result: ActionResult) => {
    setToast({
      id: Date.now(),
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleLoadSampleQuick = useCallback(() => {
    handleNotify(store.loadSampleMembers16());
    setWelcomeDismissed(true);
  }, [handleNotify, setWelcomeDismissed, store]);

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenGuide={() => setIsGuideOpen(true)}
        clubName={store.settings.clubName}
        activeCourtCount={store.activeCourtCount}
        totalCourtCount={store.courts.length}
        attendingCount={store.attendingMembers.length}
        waitingCount={store.waitingMembers.length}
        completedMatchCount={store.matches.length}
      >
        {activeTab === 'courts' && (
          <CourtsPage
            store={store}
            showWelcome={!welcomeDismissed || store.members.length === 0}
            onDismissWelcome={() => setWelcomeDismissed(true)}
            onOpenGuide={() => setIsGuideOpen(true)}
            onLoadSample={handleLoadSampleQuick}
            onNotify={handleNotify}
            onGoToMembers={() => setActiveTab('members')}
          />
        )}
        {activeTab === 'members' && <MembersPage store={store} onNotify={handleNotify} />}
        {activeTab === 'history' && <HistoryPage store={store} onNotify={handleNotify} />}
        {activeTab === 'settings' && (
          <SettingsPage
            store={store}
            onOpenGuide={() => setIsGuideOpen(true)}
            onNotify={handleNotify}
          />
        )}
      </AppShell>

      <UserGuideModal
        open={isGuideOpen}
        hasMembers={store.members.length > 0}
        onClose={() => setIsGuideOpen(false)}
        onLoadSample={handleLoadSampleQuick}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default App;
