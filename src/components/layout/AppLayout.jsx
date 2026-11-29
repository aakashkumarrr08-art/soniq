import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { PlayerBar } from '../player/PlayerBar';
import { QueueDrawer } from '../player/QueueDrawer';
import { MobileTabs } from './MobileTabs';
import { MobileDrawer } from './MobileDrawer';

export const AppLayout = () => {
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-vasufy-bg text-vasufy-text">
      {/* Desktop & Tablet Sidebar */}
      <div className="hidden md:flex h-full shrink-0">
        <Sidebar />
      </div>

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
        <Topbar onOpenDrawer={() => setIsMobileDrawerOpen(true)} />
        
        {/* Scrollable View Container (padded for bottom player and mobile tab bar) */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-36 md:pb-24">
          <Outlet />
        </main>
      </div>

      {/* Persistent Audio Player (docked above MobileTabs on mobile, at bottom on desktop) */}
      <PlayerBar />

      {/* Slide-over Queue Panel */}
      <QueueDrawer />

      {/* Mobile Left Navigation Drawer */}
      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
      />

      {/* Mobile Bottom Navigation Tabs */}
      <MobileTabs />
    </div>
  );
};
