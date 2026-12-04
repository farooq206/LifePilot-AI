
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom';

import Layout from './layouts/Layout';

import Dashboard from './pages/Dashboard';
import Assistant from './pages/Assistant';
import Tasks from './pages/Tasks';
import Calendar from './pages/Calendar';
import EmailAssistant from './pages/EmailAssistant';
import Approvals from './pages/Approvals';
import Activity from './pages/Activity';
import Memory from './pages/Memory';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/email" element={<EmailAssistant />} />
          <Route path="/approvals" element={<Approvals />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/memory" element={<Memory />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
