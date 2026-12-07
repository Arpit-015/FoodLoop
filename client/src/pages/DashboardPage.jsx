import { useAuth } from '../context/AuthContext.jsx';
import DonorDashboard from './dashboards/DonorDashboard.jsx';
import NgoDashboard from './dashboards/NgoDashboard.jsx';
import VolunteerDashboard from './dashboards/VolunteerDashboard.jsx';
import AdminDashboard from './dashboards/AdminDashboard.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';

export default function DashboardPage() {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return <LoadingSpinner fullScreen label="Loading your role dashboard..." />;
  }

  if (user.role === 'donor') return <DonorDashboard />;
  if (user.role === 'ngo') return <NgoDashboard />;
  if (user.role === 'volunteer') return <VolunteerDashboard />;
  if (user.role === 'admin') return <AdminDashboard />;

  return <DonorDashboard />;
}
