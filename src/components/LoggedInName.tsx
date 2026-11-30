import type { MouseEvent } from "react";
import { clearSession, getSession, getSessionName } from "../utils/session";

function LoggedInName() {
  const session = getSession();
  const name = session ? getSessionName(session) : "User";
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  function doLogout(event: MouseEvent<HTMLButtonElement>): void {
    event.preventDefault();
    clearSession();
    window.location.href = "/";
  }

  return (
    <div id="loggedInDiv" className="account">
      <div className="account-text">
        <span id="userName" className="who">
          <span className="visually-hidden">Logged In As </span>
          {name}
        </span>
        <span className="role">
          {session?.role === "shelter" ? "Shelter account" : "Adopter account"}
        </span>
      </div>
      <span className="account-avatar" aria-hidden="true">{initial}</span>
      <button
        type="button"
        id="logoutButton"
        className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-2"
        onClick={doLogout}
      >
        <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
        Log out
      </button>
    </div>
  );
}

export default LoggedInName;
