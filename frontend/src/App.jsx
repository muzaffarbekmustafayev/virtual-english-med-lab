import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';

// Auth
import LoginPage    from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Student
import StudentDashboard  from './pages/student/StudentDashboard';
import ModulesPage       from './pages/student/ModulesPage';
import ModuleDetailPage  from './pages/student/ModuleDetailPage';
import ExamDetailPage    from './pages/student/ExamDetailPage';
import GrammarCheckerPage from './pages/student/GrammarCheckerPage';
import ForumPage         from './pages/student/ForumPage';
import ProfilePage       from './pages/ProfilePage';
import PrePostTestPage   from './pages/student/PrePostTestPage';

// Teacher
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import GroupsPage       from './pages/teacher/GroupsPage';
import ReportsPage      from './pages/teacher/ReportsPage';
import TeacherForumPage from './pages/student/ForumPage'; // shared forum

// Admin
import AdminOverview    from './pages/admin/AdminOverview';
import UsersPage        from './pages/admin/UsersPage';
import AdminGroupsPage  from './pages/admin/AdminGroupsPage';
import ContentManager   from './pages/admin/ContentManager';

import ProtectedRoute from './components/ProtectedRoute';
import './index.css';

function ProfileRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const role = user.role === 'student_all' ? 'student' : user.role;
  return <Navigate to={`/${role}/profile`} replace />;
}

function RoleRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const role = user.role === 'student_all' ? 'student' : user.role;
  if (role === 'admin') return <Navigate to="/admin/overview" replace />;
  return <Navigate to={`/${role}/dashboard`} replace />;
}

function GuestOnly({ children }) {
  const { user } = useAuth();
  if (user) return <RoleRedirect />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <Toaster position="top-right" toastOptions={{ duration: 3500, style: { background: '#0f172a', color: '#fff', borderRadius: '14px', fontSize: '13px', fontWeight: 600, boxShadow: '0 12px 30px -8px rgba(15,23,42,0.45)' } }} />
        <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login"    element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route path="/"         element={<RoleRedirect />} />

          {/* ─── STUDENT & STUDENT_ALL ──────────────────── */}
          <Route path="/student/dashboard" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><StudentDashboard /></ProtectedRoute>
          }/>
          <Route path="/student/modules" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><ModulesPage /></ProtectedRoute>
          }/>
          <Route path="/student/modules/:id" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><ModuleDetailPage /></ProtectedRoute>
          }/>
          <Route path="/student/pre-test" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><PrePostTestPage mode="pre_test" /></ProtectedRoute>
          }/>
          <Route path="/student/post-test" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><PrePostTestPage mode="post_test" /></ProtectedRoute>
          }/>
          <Route path="/student/growth-analysis" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><PrePostTestPage mode="post_test" /></ProtectedRoute>
          }/>
          <Route path="/student/exams/:examType" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><ExamDetailPage /></ProtectedRoute>
          }/>
          <Route path="/student/grammar" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><GrammarCheckerPage /></ProtectedRoute>
          }/>
          <Route path="/student/grammar/:tab" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><GrammarCheckerPage /></ProtectedRoute>
          }/>
          <Route path="/student/forum" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><ForumPage /></ProtectedRoute>
          }/>
          <Route path="/student/profile" element={
            <ProtectedRoute allowedRoles={['student', 'student_all']}><ProfilePage /></ProtectedRoute>
          }/>

          {/* ─── PROFILE (barcha rollar) ────────────────── */}
          <Route path="/profile" element={<ProfileRedirect />} />
          <Route path="/teacher/profile" element={
            <ProtectedRoute allowedRoles={['teacher']}><ProfilePage /></ProtectedRoute>
          }/>
          <Route path="/admin/profile" element={
            <ProtectedRoute allowedRoles={['admin']}><ProfilePage /></ProtectedRoute>
          }/>

          {/* ─── TEACHER ────────────────────────────────── */}
          <Route path="/teacher/dashboard" element={
            <ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard /></ProtectedRoute>
          }/>
          <Route path="/teacher/groups" element={
            <ProtectedRoute allowedRoles={['teacher']}><GroupsPage /></ProtectedRoute>
          }/>
          <Route path="/teacher/reports" element={
            <ProtectedRoute allowedRoles={['teacher']}><ReportsPage /></ProtectedRoute>
          }/>
          <Route path="/teacher/forum" element={
            <ProtectedRoute allowedRoles={['teacher']}><TeacherForumPage /></ProtectedRoute>
          }/>

          {/* ─── ADMIN ──────────────────────────────────── */}
          <Route path="/admin/dashboard" element={<Navigate to="/admin/overview" replace />}/>
          <Route path="/admin/overview" element={
            <ProtectedRoute allowedRoles={['admin']}><AdminOverview /></ProtectedRoute>
          }/>
          <Route path="/admin/users" element={
            <ProtectedRoute allowedRoles={['admin']}><UsersPage /></ProtectedRoute>
          }/>
          <Route path="/admin/groups" element={
            <ProtectedRoute allowedRoles={['admin']}><AdminGroupsPage /></ProtectedRoute>
          }/>
          <Route path="/admin/content/:tab" element={
            <ProtectedRoute allowedRoles={['admin']}><ContentManager /></ProtectedRoute>
          }/>
          <Route path="/admin/content" element={<Navigate to="/admin/content/grammar" replace />}/>
          <Route path="/admin/forum" element={
            <ProtectedRoute allowedRoles={['admin']}><TeacherForumPage /></ProtectedRoute>
          }/>

          {/* Fallback */}
          <Route path="*" element={<RoleRedirect />}/>
        </Routes>
      </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}
