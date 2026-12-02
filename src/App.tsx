import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { EquipmentPage } from './pages/EquipmentPage';
import { HomePage } from './pages/HomePage';
import { LiveSoundPage } from './pages/LiveSoundPage';
import { LearnPage } from './pages/LearnPage';
import { MixingStationPage } from './pages/MixingStationPage';
import { SignalFlowPage } from './pages/SignalFlowPage';

export function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/" element={<LiveSoundPage />} />
        <Route path="/live-sound" element={<LiveSoundPage />} />
        <Route path="/studio" element={<HomePage />} />
        <Route path="/mixing-station" element={<MixingStationPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/sandbox" element={<Navigate to="/mixing-station?tab=track-mixer" replace />} />
        <Route path="/signal-flow" element={<SignalFlowPage />} />
        <Route path="/equipment" element={<EquipmentPage />} />

        {/* Legacy .html bookmark redirects */}
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="/mixing-station.html" element={<Navigate to="/mixing-station" replace />} />
        <Route path="/learn.html" element={<Navigate to="/learn" replace />} />
        <Route path="/sandbox.html" element={<Navigate to="/mixing-station?tab=track-mixer" replace />} />
        <Route path="/signal-flow.html" element={<Navigate to="/signal-flow" replace />} />
        <Route path="/equipment.html" element={<Navigate to="/equipment" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
}

