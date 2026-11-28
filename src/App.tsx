import type { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useData } from './state/DataContext';
import { ToastStack } from './components/ui/ToastStack';
import { AppShell } from './components/layout/AppShell';
import { Landing } from './pages/Landing';
import { Setup } from './pages/Setup';
import { Dashboard } from './pages/Dashboard';
import { CalendarPage } from './pages/CalendarPage';
import { TasksPage } from './pages/TasksPage';
import { PlannerPage } from './pages/PlannerPage';
import { SettingsPage } from './pages/SettingsPage';

function RequireOnboard({ children }: { children: ReactNode }) {
  const { data } = useData();
  if (!data.meta.onboarded) return <Navigate to="/setup" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <HashRouter>
      <ToastStack />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/setup" element={<Setup />} />
        <Route
          path="/app"
          element={
            <RequireOnboard>
              <AppShell />
            </RequireOnboard>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="planner" element={<PlannerPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
