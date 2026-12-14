import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import HomeRolePage from './pages/HomeRolePage';
import LearnWorkflowPage from './lessons/LearnWorkflowPage';
import MixerPage from './mixer-ui/MixerPage';
import ChallengesPage from './challenges/ChallengesPage';
import MeasurePage from './pages/MeasurePage';
import TuningGuidePage from './pages/TuningGuidePage';
import { EquipmentPage } from './pages/EquipmentPage';
import { SignalFlowPage } from './pages/SignalFlowPage';
import { useAppStore } from './store/useAppStore';

const AnalogPage = lazy(() => import('./mixer-ui/AnalogPage'));
const RoomPage = lazy(() => import('./room-sim/RoomPage'));
const MixingStationPage = lazy(() => import('./pages/MixingStationPage').then(m => ({default:m.MixingStationPage})));

const TRACKED_WORKFLOW_ROUTES = new Set([
  '/analog',
  '/learn',
  '/mixer',
  '/room',
  '/challenges',
  '/measure',
]);

function RouteSessionTracker() {
  const { pathname } = useLocation();
  const setLastRoute = useAppStore((s) => s.setLastRoute);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (TRACKED_WORKFLOW_ROUTES.has(pathname)) {
      setLastRoute(pathname);
    }
  }, [pathname, setLastRoute]);

  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <RouteSessionTracker />
      <Navbar />
      <Suspense fallback={<main className="page-shell" role="status">Loading?</main>}>
      <Routes>
        <Route path="/analog" element={<AnalogPage />} />
        <Route path="/" element={<HomeRolePage />} />
        <Route path="/learn" element={<LearnWorkflowPage />} />
        <Route path="/mixer" element={<MixerPage />} />
        <Route path="/room" element={<RoomPage />} />
        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/measure" element={<MeasurePage />} />
        <Route path="/tuning-guide" element={<TuningGuidePage />} />
        <Route path="/live-sound" element={<MeasurePage />} />
        <Route path="/studio" element={<Navigate to="/" replace />} />
        <Route path="/mixing-station" element={<MixingStationPage />} />
        <Route path="/sandbox" element={<Navigate to="/mixer" replace />} />
        <Route path="/signal-flow" element={<SignalFlowPage />} />
        <Route path="/equipment" element={<EquipmentPage />} />

        {/* Legacy .html bookmark redirects */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="/mixing-station.html" element={<Navigate to="/mixer" replace />} />
        <Route path="/learn.html" element={<Navigate to="/learn" replace />} />
        <Route path="/sandbox.html" element={<Navigate to="/mixer" replace />} />
        <Route path="/signal-flow.html" element={<Navigate to="/signal-flow" replace />} />
        <Route path="/equipment.html" element={<Navigate to="/equipment" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <Footer />
    </BrowserRouter>
  );
}

