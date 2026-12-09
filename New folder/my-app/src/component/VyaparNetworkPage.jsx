import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileText, Search, Sparkles } from "lucide-react";

const invoiceFilters = [
  { value: "all", label: "All" },
  { value: "converted", label: "Converted" },
  { value: "not-converted", label: "Not Converted" },
];

export default function VyaparNetworkPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);
  const selectedFilter = invoiceFilters.find((option) => option.value === filter);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!filterRef.current?.contains(event.target)) setFilterOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  return (
    <section className="vyapar-network-page">
      <header className="vyapar-network-heading">
        <h1>Your Vyapar Network</h1>
      </header>

      <div className="vyapar-network-content">
        <section className="network-users-panel" aria-label="Connected users">
          <label className="network-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search Network"
              aria-label="Search Network"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="network-users-table">
            <div className="network-table-heading">
              <span>Connected Users</span>
              <span>Balance</span>
            </div>
            {query && (
              <p className="network-search-empty">No connected users found.</p>
            )}
          </div>
        </section>

        <section className="network-invoices-panel" aria-label="Shared invoices">
          <div className="network-invoices-toolbar">
            <span>Filter By:</span>
            <div className="network-filter-picker" ref={filterRef}>
              <button
                type="button"
                className="network-filter-button"
                aria-haspopup="listbox"
                aria-expanded={filterOpen}
                onClick={() => setFilterOpen((open) => !open)}
              >
                {filter === "all" ? "All Invoices" : selectedFilter.label}
                <ChevronDown size={16} />
              </button>
              {filterOpen && (
                <div className="network-filter-menu" role="listbox" aria-label="Invoice status">
                  {invoiceFilters.map((option) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={filter === option.value}
                      className={filter === option.value ? "selected" : ""}
                      key={option.value}
                      onClick={() => {
                        setFilter(option.value);
                        setFilterOpen(false);
                      }}
                    >
                      {option.label}
                      {filter === option.value && <span aria-hidden="true">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="network-invoices-empty">
            <div className="network-empty-illustration" aria-hidden="true">
              <span className="network-empty-star star-one"><Sparkles size={12} /></span>
              <span className="network-empty-star star-two"><Sparkles size={10} /></span>
              <div className="network-empty-circle">
                <FileText size={42} strokeWidth={1.6} />
                <span className="network-empty-card card-one" />
                <span className="network-empty-card card-two" />
              </div>
            </div>
            <h2>No Invoice Shared</h2>
            <p>You have not sent or received an invoice<br />with this party yet</p>
          </div>
        </section>
      </div>
    </section>
  );
}
