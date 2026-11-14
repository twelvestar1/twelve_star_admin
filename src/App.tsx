import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireStaff } from './lib/auth'
import { AdminCareerPage } from './pages/admin/AdminCareerPage'
import { AdminCompaniesPage } from './pages/admin/AdminCompaniesPage'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminResourcesPage } from './pages/admin/AdminResourcesPage'
import { AdminSurveyPage } from './pages/admin/AdminSurveyPage'
import { AdminStaffPage } from './pages/admin/AdminStaffPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { AdminUserDetailPage } from './pages/admin/AdminUserDetailPage'
import { AdminProfilePage } from './pages/admin/AdminProfilePage'
import { LoginPage } from './pages/auth/LoginPage'
import { VerifyOtpPage } from './pages/auth/VerifyOtpPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route
          path="/"
          element={
            <RequireStaff>
              <AdminOverviewPage />
            </RequireStaff>
          }
        />
        <Route
          path="/users"
          element={
            <RequireStaff>
              <AdminUsersPage />
            </RequireStaff>
          }
        />
        <Route
          path="/users/:id"
          element={
            <RequireStaff>
              <AdminUserDetailPage />
            </RequireStaff>
          }
        />
        <Route
          path="/companies"
          element={
            <RequireStaff>
              <AdminCompaniesPage />
            </RequireStaff>
          }
        />
        <Route
          path="/companies/:id"
          element={
            <RequireStaff>
              <AdminUserDetailPage />
            </RequireStaff>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireStaff>
              <AdminProfilePage />
            </RequireStaff>
          }
        />
        <Route
          path="/survey"
          element={
            <RequireStaff>
              <AdminSurveyPage />
            </RequireStaff>
          }
        />
        <Route
          path="/career"
          element={
            <RequireStaff>
              <AdminCareerPage />
            </RequireStaff>
          }
        />
        <Route
          path="/resources"
          element={
            <RequireStaff>
              <AdminResourcesPage />
            </RequireStaff>
          }
        />
        <Route
          path="/staff"
          element={
            <RequireStaff>
              <AdminStaffPage />
            </RequireStaff>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
