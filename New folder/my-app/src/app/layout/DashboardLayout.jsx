import { useState } from "react";
import { Menu, MoreVertical, Plus, Search } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import { getPagePath } from "@/app/routes";

export default function DashboardLayout({ hideSidebar = false, hideTopbar = false, hideHeader = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const navigateToPage = (page) => {
    const options = page === "Settings"
      ? { state: { from: location.pathname } }
      : undefined;
    navigate(getPagePath(page), options);
  };

  const handleSidebarNavigate = (page) => {
    setMobileNavOpen(false);
    navigateToPage(page);
  };

  return (
    <div className="app-layout">
      {!hideSidebar && mobileNavOpen && (
        <button
          className="mobile-nav-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      {!hideSidebar && (
        <Sidebar
          activePage={location.pathname}
          onNavigate={handleSidebarNavigate}
          onClose={() => setMobileNavOpen(false)}
          mobileNavOpen={mobileNavOpen}
        />
      )}
      <main className="dashboard">
        {!hideHeader && (hideTopbar ? (
          <header className="setup-mobile-topbar">
            {!hideSidebar && (
              <button
                className="mobile-nav-toggle"
                type="button"
                aria-label="Open navigation menu"
                aria-controls="app-sidebar"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
              >
                <Menu size={20} />
              </button>
            )}
          </header>
        ) : (
          <header className="topbar">
            {!hideSidebar && (
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label="Open navigation menu"
              aria-controls="app-sidebar"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={20} />
            </button>
            )}
            <label className="transaction-search">
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search Transactions"
                aria-label="Search Transactions"
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
              />
            </label>
            <div className="topbar-actions">
              <button
                className="action-button sale-button"
                onClick={() => navigateToPage("Add Sale")}
              >
                <Plus size={16} strokeWidth={3} />
                Add Sale
              </button>
              <button
                className="action-button purchase-button"
                onClick={() => navigateToPage("Purchase")}
              >
                <Plus size={16} strokeWidth={3} />
                Add Purchase
              </button>
              <button className="quick-add-button" aria-label="More quick actions">
                <Plus size={19} />
              </button>
              <span className="topbar-divider" />
              <button className="more-button" aria-label="More options">
                <MoreVertical size={19} />
              </button>
            </div>
          </header>
        ))}
        <Outlet context={{ globalSearch, setGlobalSearch }} />
      </main>
    </div>
  );
}

