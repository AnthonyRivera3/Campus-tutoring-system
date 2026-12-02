// Who's logged in. Login.jsx saves `token` and `user` to sessionStorage;
// LogoutButton (and apiRequest, on an expired token) clears them.

// The logged-in user, { id, username, email, role }, or null if nobody is
// logged in
export function getCurrentUser() {
  if (!sessionStorage.getItem("token")) return null;
  try {
    return JSON.parse(sessionStorage.getItem("user"));
  } catch {
    return null;
  }
}

// The page a user lands on after login: their dashboard
export function homePath(user) {
  if (!user) return "/login";
  return user.role === "TUTOR" ? "/tutor-dashboard" : "/dashboard";
}
