import { Navigate, Route, Routes } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  Droplet,
  HeartHandshake,
  History,
  Hospital as HospitalIcon,
  LayoutDashboard,
  PlusCircle,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PublicLayout } from '../layouts/PublicLayout';

// Public Pages
import About from '../pages/public/About';
import BecomeDonor from '../pages/public/BecomeDonor';
import BloodBanks from '../pages/public/BloodBanks';
import Contact from '../pages/public/Contact';
import EmergencyRequest from '../pages/public/EmergencyRequest';
import FAQ from '../pages/public/FAQ';
import FindBlood from '../pages/public/FindBlood';
import ForgotPassword from '../pages/public/ForgotPassword';
import Home from '../pages/public/Home';
import Login from '../pages/public/Login';
import Register from '../pages/public/Register';
import ResetPassword from '../pages/public/ResetPassword';

// Donor Pages
import DonorHistory from '../pages/donor/DonorHistory';
import DonorNotifications from '../pages/donor/DonorNotifications';
import DonorOverview from '../pages/donor/DonorOverview';
import DonorProfile from '../pages/donor/DonorProfile';
import DonorRequests from '../pages/donor/DonorRequests';
import DonorSettings from '../pages/donor/DonorSettings';

// Patient Pages
import PatientCreateRequest from '../pages/patient/PatientCreateRequest';
import PatientFindBlood from '../pages/patient/PatientFindBlood';
import PatientHistory from '../pages/patient/PatientHistory';
import PatientNotifications from '../pages/patient/PatientNotifications';
import PatientOverview from '../pages/patient/PatientOverview';
import PatientProfile from '../pages/patient/PatientProfile';
import PatientTrackRequests from '../pages/patient/PatientTrackRequests';

// Hospital Pages
import HospitalCreateRequest from '../pages/hospital/HospitalCreateRequest';
import HospitalHistory from '../pages/hospital/HospitalHistory';
import HospitalInventorySearch from '../pages/hospital/HospitalInventorySearch';
import HospitalNotifications from '../pages/hospital/HospitalNotifications';
import HospitalOverview from '../pages/hospital/HospitalOverview';
import HospitalProfileStaff from '../pages/hospital/HospitalProfileStaff';
import HospitalRequests from '../pages/hospital/HospitalRequests';

// Tracking Page
import TrackRequestPage from '../pages/tracking/TrackRequestPage';
import NotificationsPage from '../pages/NotificationsPage';

// Admin Pages
import AdminBloodBanks from '../pages/admin/AdminBloodBanks';
import AdminDonors from '../pages/admin/AdminDonors';
import AdminHospitals from '../pages/admin/AdminHospitals';
import AdminInventory from '../pages/admin/AdminInventory';
import AdminOverview from '../pages/admin/AdminOverview';
import AdminReports from '../pages/admin/AdminReports';
import AdminRequests from '../pages/admin/AdminRequests';
import AdminSettings from '../pages/admin/AdminSettings';
import AdminUsers from '../pages/admin/AdminUsers';

const DONOR_NAV = [
  { to: '/dashboard/donor', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/donor/profile', label: 'Profile', icon: User },
  { to: '/dashboard/donor/history', label: 'Donation History', icon: History },
  { to: '/dashboard/donor/requests', label: 'Requests', icon: HeartHandshake },
  { to: '/dashboard/donor/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard/donor/settings', label: 'Settings', icon: Settings },
];

const PATIENT_NAV = [
  { to: '/dashboard/patient', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/patient/find-blood', label: 'Find Blood', icon: Search },
  { to: '/dashboard/patient/create-request', label: 'Create Request', icon: PlusCircle },
  { to: '/dashboard/patient/track', label: 'Track Requests', icon: Activity },
  { to: '/dashboard/patient/history', label: 'Request History', icon: History },
  { to: '/dashboard/patient/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard/patient/profile', label: 'Profile', icon: User },
];

const HOSPITAL_NAV = [
  { to: '/dashboard/hospital', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/hospital/inventory', label: 'Inventory Search', icon: Search },
  { to: '/dashboard/hospital/create-request', label: 'Create Request', icon: PlusCircle },
  { to: '/dashboard/hospital/requests', label: 'Request Management', icon: ClipboardList },
  { to: '/dashboard/hospital/history', label: 'History', icon: History },
  { to: '/dashboard/hospital/staff', label: 'Staff & Profile', icon: Users },
  { to: '/dashboard/hospital/notifications', label: 'Notifications', icon: Bell },
];

const ADMIN_NAV = [
  { to: '/dashboard/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/admin/users', label: 'User Management', icon: Users },
  { to: '/dashboard/admin/donors', label: 'Donor Management', icon: HeartHandshake },
  { to: '/dashboard/admin/hospitals', label: 'Hospital Management', icon: HospitalIcon },
  { to: '/dashboard/admin/blood-banks', label: 'Blood Banks', icon: Building2 },
  { to: '/dashboard/admin/inventory', label: 'Inventory', icon: Droplet },
  { to: '/dashboard/admin/requests', label: 'Requests', icon: ClipboardList },
  { to: '/dashboard/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/dashboard/admin/settings', label: 'Settings', icon: Settings },
];

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/find-blood" element={<FindBlood />} />
        <Route path="/become-donor" element={<BecomeDonor />} />
        <Route path="/blood-banks" element={<BloodBanks />} />
        <Route path="/emergency-request" element={<EmergencyRequest />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* Donor Dashboard */}
      <Route
        path="/dashboard/donor"
        element={
          <ProtectedRoute allowedRoles={['donor']}>
            <DashboardLayout title="Donor Portal" navItems={DONOR_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<DonorOverview />} />
        <Route path="profile" element={<DonorProfile />} />
        <Route path="history" element={<DonorHistory />} />
        <Route path="requests" element={<DonorRequests />} />
        <Route path="notifications" element={<DonorNotifications />} />
        <Route path="settings" element={<DonorSettings />} />
      </Route>

      {/* Patient Dashboard */}
      <Route
        path="/dashboard/patient"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <DashboardLayout title="Patient Portal" navItems={PATIENT_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<PatientOverview />} />
        <Route path="find-blood" element={<PatientFindBlood />} />
        <Route path="create-request" element={<PatientCreateRequest />} />
        <Route path="track" element={<PatientTrackRequests />} />
        <Route path="history" element={<PatientHistory />} />
        <Route path="notifications" element={<PatientNotifications />} />
        <Route path="profile" element={<PatientProfile />} />
      </Route>

      {/* Hospital Dashboard */}
      <Route
        path="/dashboard/hospital"
        element={
          <ProtectedRoute allowedRoles={['hospital']}>
            <DashboardLayout title="Hospital Portal" navItems={HOSPITAL_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<HospitalOverview />} />
        <Route path="inventory" element={<HospitalInventorySearch />} />
        <Route path="create-request" element={<HospitalCreateRequest />} />
        <Route path="requests" element={<HospitalRequests />} />
        <Route path="history" element={<HospitalHistory />} />
        <Route path="staff" element={<HospitalProfileStaff />} />
        <Route path="notifications" element={<HospitalNotifications />} />
      </Route>

      {/* Admin Dashboard */}
      <Route
        path="/dashboard/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <DashboardLayout title="Admin Control Center" navItems={ADMIN_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="donors" element={<AdminDonors />} />
        <Route path="hospitals" element={<AdminHospitals />} />
        <Route path="blood-banks" element={<AdminBloodBanks />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="requests" element={<AdminRequests />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="notifications" element={<NotificationsPanel />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      {/* Live Donor Tracking */}
      <Route
        path="/track/:requestId"
        element={
          <ProtectedRoute allowedRoles={['patient', 'hospital', 'donor']}>
            <TrackRequestPage />
          </ProtectedRoute>
        }
      />

      {/* Full Notifications Page */}
      <Route
        path="/notifications"
        element={
          <ProtectedRoute allowedRoles={['donor', 'patient', 'hospital', 'admin']}>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
