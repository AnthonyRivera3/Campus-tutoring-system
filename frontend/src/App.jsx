import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import TutorDashboard from "./pages/TutorDashboard";
import StudentBookings from "./pages/Studentbookings/StudentBookings";
import MyProfile from "./pages/MyProfile";
import TutorProfile from "./pages/TutorProfile";
import RequireAuth from "./components/RequireAuth";
import ForgotPassword from "./pages/forgot-password/Forgot-password";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Need a login. RequireAuth sends everyone else to the login page,
            or to their own dashboard if it's the wrong account type. */}
        <Route
          path="/dashboard"
          element={
            <RequireAuth role="STUDENT">
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/student-bookings"
          element={
            <RequireAuth role="STUDENT">
              <StudentBookings />
            </RequireAuth>
          }
        />
        <Route
          path="/tutor-dashboard"
          element={
            <RequireAuth role="TUTOR">
              <TutorDashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <MyProfile />
            </RequireAuth>
          }
        />

        {/* Public: anyone can view a tutor's profile */}
        <Route path="/tutors/:id" element={<TutorProfile />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
