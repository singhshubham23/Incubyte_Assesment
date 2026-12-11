import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function Navigation() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  function exit() {
    signOut();
    navigate("/");
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/">
        <span className="brand__mark">g</span>
        gather
      </Link>
      <nav className="site-nav" aria-label="Main navigation">
        <NavLink to="/" end>Discover</NavLink>
        <NavLink to="/bookings">My bookings</NavLink>
        {user?.role === "admin" && <NavLink to="/admin">Manage events</NavLink>}
      </nav>
      <div className="site-header__user">
        <span className="user-badge" aria-hidden="true">{user?.name.slice(0, 1).toUpperCase()}</span>
        <span className="site-header__name">{user?.name}</span>
        <button type="button" className="button button--quiet" onClick={exit}>Sign out</button>
      </div>
    </header>
  );
}
