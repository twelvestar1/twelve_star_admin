import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layout/AppShell'
import { RequireStaff } from './lib/auth'
import { AdminCareerPage } from './pages/admin/AdminCareerPage'
import { AdminCompaniesPage } from './pages/admin/AdminCompaniesPage'
import { AdminGuardianRequestsPage } from './pages/admin/AdminGuardianRequestsPage'
import { AdminParentsPage } from './pages/admin/AdminParentsPage'
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage'
import { AdminLeadsPage } from './pages/admin/AdminLeadsPage'
import { AdminLegalPage } from './pages/admin/AdminLegalPage'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminProjectsPage } from './pages/admin/AdminProjectsPage'
import { AdminResourcesPage } from './pages/admin/AdminResourcesPage'
import { AdminSpotlightsPage } from './pages/admin/AdminSpotlightsPage'
import { AdminSubscriptionsPage } from './pages/admin/AdminSubscriptionsPage'
import { AdminSurveyPage } from './pages/admin/AdminSurveyPage'
import { AdminStaffPage } from './pages/admin/AdminStaffPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { AdminUserDetailPage } from './pages/admin/AdminUserDetailPage'
import { AdminProfilePage } from './pages/admin/AdminProfilePage'
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage'
import { AdminAuditPage } from './pages/admin/AdminAuditPage'
import { LoginPage } from './pages/auth/LoginPage'
import { VerifyOtpPage } from './pages/auth/VerifyOtpPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route
          element={
            <RequireStaff>
              <AdminLayout />
            </RequireStaff>
          }
        >
          <Route index element={<AdminOverviewPage />} />
          <Route path="/students" element={<AdminStudentsPage />} />
          <Route path="/students/:id" element={<AdminUserDetailPage />} />
          <Route path="/parents" element={<AdminParentsPage />} />
          <Route path="/parents/:id" element={<AdminUserDetailPage />} />
          <Route path="/guardian-requests" element={<AdminGuardianRequestsPage />} />
          <Route path="/users" element={<AdminUsersPage />} />
          <Route path="/users/:id" element={<AdminUserDetailPage />} />
          <Route path="/companies" element={<AdminCompaniesPage />} />
          <Route path="/companies/:id" element={<AdminUserDetailPage />} />
          <Route path="/projects" element={<AdminProjectsPage />} />
          <Route path="/subscriptions" element={<AdminSubscriptionsPage />} />
          <Route path="/career" element={<AdminCareerPage />} />
          <Route
            path="/resources"
            element={<AdminResourcesPage key="library" section="library" />}
          />
          <Route
            path="/career-guide"
            element={<AdminResourcesPage key="career-guide" section="career-guide" />}
          />
          <Route path="/spotlights" element={<AdminSpotlightsPage />} />
          <Route path="/survey" element={<AdminSurveyPage />} />
          <Route path="/leads" element={<AdminLeadsPage />} />
          <Route path="/staff" element={<AdminStaffPage />} />
          <Route path="/audit" element={<AdminAuditPage />} />
          <Route path="/legal" element={<AdminLegalPage />} />
          <Route path="/profile" element={<AdminProfilePage />} />
          <Route path="/settings" element={<AdminSettingsPage />} />
          <Route path="/settings/:section" element={<AdminSettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
