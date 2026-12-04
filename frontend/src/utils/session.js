// Who's logged in. Login.jsx saves `token` and `user` to sessionStorage;
// LogoutButton (and apiRequest, on an expired token) clears them.

// True if the login token has expired (or isn't a readable token).
// The token is a JWT: its middle part is base64url JSON whose `exp` is the
// expiry time in seconds. This only reads it; the backend still checks the
// signature on every request.
function isExpired(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return typeof exp !== "number" || exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

// The logged-in user, { id, username, email, role, avatar_url? }, or null if
// nobody is logged in. An expired login is cleared and counts as logged out.
export function getCurrentUser() {
  const token = sessionStorage.getItem("token");
  if (!token) return null;

  if (isExpired(token)) {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    return null;
  }

  try {
    return JSON.parse(sessionStorage.getItem("user"));
  } catch {
    return null;
  }
}

// Update only the fields actually changed on the server, leaving role/email/id
// and the JWT untouched. Consumers may listen for this event as needed.
export function updateCurrentUser(changes) {
  const user = getCurrentUser();
  if (!user) return null;
  const updated = { ...user, ...changes };
  sessionStorage.setItem("user", JSON.stringify(updated));
  window.dispatchEvent(new Event("campusconnect:user-updated"));
  return updated;
}

// The page a user lands on after login: their dashboard
export function homePath(user) {
  if (!user) return "/login";
  return user.role === "TUTOR" ? "/tutor-dashboard" : "/dashboard";
}
