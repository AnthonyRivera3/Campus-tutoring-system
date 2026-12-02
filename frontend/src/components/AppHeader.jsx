import { Link } from "react-router-dom";
import SearchBar from "./SearchBar";
import LogoutButton from "./LogoutButton";
import { getCurrentUser, homePath } from "../utils/session";

// Top bar shared by the dashboards and profile pages. The logo goes back to
// the user's dashboard. Styled by .dashboard-header in pages/Dashboard.css.
function AppHeader({ showSearch = false }) {
  const user = getCurrentUser();

  return (
    <header className="dashboard-header">
      <h2>
        <Link to={homePath(user)} className="header-brand">
          Campus<span>Connect</span>
        </Link>
      </h2>

      {showSearch && <SearchBar />}

      <div className="header-actions">
        {user ? (
          <>
            <Link to="/profile" className="header-profile">
              My Profile
            </Link>
            <LogoutButton />
          </>
        ) : (
          <Link to="/login" className="header-profile">
            Log In
          </Link>
        )}
      </div>
    </header>
  );
}

export default AppHeader;
