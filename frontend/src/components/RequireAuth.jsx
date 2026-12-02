import { Navigate } from "react-router-dom";
import { getCurrentUser, homePath } from "../utils/session";

// Wraps a page that needs a login (used in App.jsx).
//   Not logged in (or the login expired) -> the login page
//   Logged in with the wrong account type -> their own dashboard
//     (e.g. a tutor opening /dashboard goes to /tutor-dashboard)
// Leave `role` out to allow any logged-in user.
//
// This only decides what the browser shows. The backend still checks the
// token and role on every API request.
function RequireAuth({ role, children }) {
  const user = getCurrentUser();

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homePath(user)} replace />;

  return children;
}

export default RequireAuth;
