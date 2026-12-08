import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { ToastProvider } from '../components/feedback/Toast';
import { AppShell } from '../components/layout/AppShell';
import { CommandPalette } from '../components/navigation/CommandPalette';
import { ThemeProvider } from './providers/ThemeProvider';
import { parseRoute } from './routes';

import type { StudioMode } from '../features/studio/StudioWorkspace';
const StudioWorkspace = lazy(() => import('../features/studio/StudioWorkspace').then(module => ({default:module.StudioWorkspace})));
const OverviewDashboard = lazy(() => import('../features/dashboard/OverviewDashboard').then(module => ({ default: module.OverviewDashboard })));
const CompareImagesView = lazy(() => import('../features/image-intelligence/CompareImagesView').then(module => ({ default: module.CompareImagesView })));
const CapacityAnalyzer = lazy(() => import('../features/image-intelligence/CapacityAnalyzer').then(module => ({ default: module.CapacityAnalyzer })));
const ImageInspector = lazy(() => import('../features/image-intelligence/ImageInspector').then(module => ({ default: module.ImageInspector })));
const SecurityCenter = lazy(() => import('../features/security/SecurityCenter').then(module => ({ default: module.SecurityCenter })));
const OperationHistoryView = lazy(() => import('../features/history/OperationHistoryView').then(module => ({ default: module.OperationHistoryView })));
const SteganographyExplorer = lazy(() => import('../features/learning/SteganographyExplorer').then(module => ({ default: module.SteganographyExplorer })));
const SettingsView = lazy(() => import('../features/settings/SettingsView').then(module => ({ default: module.SettingsView })));
const BitPlaneInspector = lazy(() => import('../features/image-intelligence/BitPlaneInspector').then(module => ({ default: module.BitPlaneInspector })));
const MultiCarrierWorkspace = lazy(() => import('../features/sharding/MultiCarrierWorkspace').then(module => ({ default: module.MultiCarrierWorkspace })));
const ProvenanceWorkspace = lazy(() => import('../features/provenance/ProvenanceWorkspace').then(module => ({ default: module.ProvenanceWorkspace })));


export const AppContent: React.FC = () => {
  const [currentView, setCurrentView] = useState(() => parseRoute(window.location.pathname).view);
  const [studioMode, setStudioMode] = useState<StudioMode>(() => parseRoute(window.location.pathname).mode);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);

  // Sync browser popstate (back/forward)
  useEffect(() => {
    const handlePopState = () => {
      const route = parseRoute(window.location.pathname);
      setCurrentView(route.view);
      setStudioMode(route.mode);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Global Cmd/Ctrl + K shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (viewId: string) => {
    let targetView = viewId;
    if (viewId === 'extract') {
      targetView = 'studio';
      setStudioMode('extract');
    } else if (viewId === 'hide' || viewId === 'studio') {
      targetView = 'studio';
      setStudioMode('hide');
    }
    setCurrentView(targetView);

    if (typeof window !== 'undefined') {
      const targetPath = viewId === 'extract' ? '/extract' : targetView === 'overview' ? '/' : `/${targetView}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
  };

  const renderActiveView = () => {
    switch (currentView) {
      case 'studio':
      case 'hide':
        return (
          <StudioWorkspace
            key={`studio-${studioMode}`}
            initialMode={studioMode}
            onModeChange={setStudioMode}
          />
        );
      case 'overview':
        return <OverviewDashboard onNavigate={handleNavigate} />;
      case 'compare':
        return <CompareImagesView />;
      case 'analyzer':
        return <CapacityAnalyzer />;
      case 'inspector':
        return <ImageInspector />;
      case 'bitplane':
        return <BitPlaneInspector />;
      case 'sharding':
        return <MultiCarrierWorkspace />;
      case 'provenance':
        return <ProvenanceWorkspace />;
      case 'security':
        return <SecurityCenter />;
      case 'history':
        return <OperationHistoryView onNavigate={handleNavigate} />;
      case 'faq':
      case 'learn':
        return <SteganographyExplorer />;
      case 'settings':
        return <SettingsView />;
      default:
        return (
          <StudioWorkspace
            key={`studio-${studioMode}`}
            initialMode={studioMode}
            onModeChange={setStudioMode}
          />
        );
    }
  };

  return (
    <AppShell
      currentView={currentView}
      onNavigate={handleNavigate}
      onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      studioMode={studioMode}
      onStudioModeChange={(newMode) => {
        setStudioMode(newMode);
        setCurrentView('studio');
        window.history.replaceState(null, '', newMode === 'extract' ? '/extract' : '/studio');
      }}
    >
      <Suspense fallback={<div role="status" className="p-8 text-slate-400">Loading workspace...</div>}>
        {renderActiveView()}
      </Suspense>

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
      />
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
