import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  FileSpreadsheet,
  Filter,
  Info,
  MessageCircle,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Settings,
  X,
} from "lucide-react";
import { createParty, listParties } from "./partiesApi";

const emptyParty = {
  name: "",
  gstin: "",
  phone: "",
  gstType: "Unregistered/Consumer",
  state: "",
  email: "",
  billingAddress: "India",
  billingAddressLine1: "",
  billingAddressLine2: "",
  billingAddressCity: "",
  billingAddressState: "",
  billingAddressPincode: "",
  shippingAddress: "",
  shippingAddressLine1: "",
  shippingAddressLine2: "",
  shippingAddressCity: "",
  shippingAddressState: "",
  shippingAddressPincode: "",
  creditLimit: "",
  creditLimitUnlimited: true,
  openingBalance: "",
  balanceAsOf: "",
  creditPeriod: "",
  additionalFields: [
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Date" },
  ],
};

export function PartyModal({ onClose, onSave, error = "" }) {
  const [party, setParty] = useState(emptyParty);
  const [activeTab, setActiveTab] = useState("GST & Address");
  const [showShippingAddress, setShowShippingAddress] = useState(false);
  const [showDetailedAddress, setShowDetailedAddress] = useState(false);
  const [showShippingDetailedAddress, setShowShippingDetailedAddress] = useState(false);
  const formRef = useRef(null);

  const updateParty = (key, value) => {
    setParty((previous) => ({ ...previous, [key]: value }));
  };

  const submit = async (keepOpen = false) => {
    if (!formRef.current.reportValidity()) return;
    const saved = await onSave(party, keepOpen);
    if (saved === false) return;
    if (keepOpen && saved !== false) {
      setParty(emptyParty);
      setActiveTab("GST & Address");
      setShowShippingAddress(false);
      setShowDetailedAddress(false);
      setShowShippingDetailedAddress(false);
    }
  };

  const renderDetailedAddress = (kind) => (
    <div className="party-detailed-address">
      {["Line1", "Line2", "City", "State", "Pincode"].map((field) => {
        const key = `${kind}${field}`;
        const label = field === "Line1" ? "Address Line 1" : field === "Line2" ? "Address Line 2" : field;
        return (
          <input
            key={key}
            placeholder={label}
            aria-label={`${kind} ${label}`}
            value={party[key]}
            onChange={(event) => updateParty(key, event.target.value)}
          />
        );
      })}
    </div>
  );

  return (
    <div
      className="party-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="party-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="party-modal-title"
      >
        <header className="party-modal-header">
          <h2 id="party-modal-title">Add Party</h2>
          <button type="button" aria-label="Party settings">
            <Settings size={20} />
          </button>
          <button type="button" aria-label="Close dialog" onClick={onClose}>
            <X size={22} />
          </button>
        </header>

        <form
          ref={formRef}
          className="party-modal-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="party-primary-fields">
            <input
              autoFocus
              required
              placeholder="Party Name *"
              aria-label="Party Name"
              value={party.name}
              onChange={(event) => updateParty("name", event.target.value)}
            />
            <div className="party-input-with-info">
              <input
                placeholder="GSTIN"
                aria-label="GSTIN"
                value={party.gstin}
                onChange={(event) => updateParty("gstin", event.target.value)}
              />
              <Info size={13} />
            </div>
            <input
              type="tel"
              placeholder="Phone Number"
              aria-label="Phone Number"
              value={party.phone}
              onChange={(event) => updateParty("phone", event.target.value)}
            />
          </div>
          {error && <p className="party-modal-error" role="alert">{error}</p>}

          <div className="party-modal-tabs" role="tablist" aria-label="Party information">
            {["GST & Address", "Credit & Balance", "Additional Fields"].map((tab) => (
              <button
                className={activeTab === tab ? "active" : ""}
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                type="button"
                onClick={() => setActiveTab(tab)}
              >
                {tab}
                {tab === "Credit & Balance" && <span className="party-new-badge">New</span>}
              </button>
            ))}
          </div>

          {activeTab === "GST & Address" && (
            <div className="party-address-layout">
              <div className="party-tax-fields">
                <label className="party-floating-select">
                  <span>GST Type</span>
                  <select
                    value={party.gstType}
                    onChange={(event) => updateParty("gstType", event.target.value)}
                  >
                    <option>Unregistered/Consumer</option>
                    <option>Registered Business - Regular</option>
                    <option>Registered Business - Composition</option>
                    <option>Overseas</option>
                  </select>
                </label>
                <select
                  aria-label="State"
                  value={party.state}
                  onChange={(event) => updateParty("state", event.target.value)}
                >
                  <option value="">State</option>
                  <option>Delhi</option>
                  <option>Haryana</option>
                  <option>Rajasthan</option>
                  <option>Uttar Pradesh</option>
                </select>
                <input
                  type="email"
                  placeholder="Email ID"
                  aria-label="Email ID"
                  value={party.email}
                  onChange={(event) => updateParty("email", event.target.value)}
                />
              </div>

              <div className="party-address-fields">
                <h3>Billing Address</h3>
                <textarea
                  placeholder="Billing Address"
                  aria-label="Billing Address"
                  value={party.billingAddress}
                  onChange={(event) => updateParty("billingAddress", event.target.value)}
                />
                <button
                  className="party-detail-address-toggle"
                  type="button"
                  onClick={() => setShowDetailedAddress((show) => !show)}
                >
                  <span aria-hidden="true">◉</span>
                  {showDetailedAddress ? "Hide Detailed Address" : "Show Detailed Address"}
                </button>
                {showDetailedAddress && renderDetailedAddress("billingAddress")}
              </div>

              <div className="party-shipping-fields">
                <h3>Shipping Address</h3>
                {!showShippingAddress ? (
                  <button
                    type="button"
                    onClick={() => setShowShippingAddress(true)}
                  >
                    + Add New Address
                  </button>
                ) : (
                  <>
                    <textarea
                      placeholder="Shipping Address"
                      aria-label="Shipping Address"
                      value={party.shippingAddress}
                      onChange={(event) => updateParty("shippingAddress", event.target.value)}
                    />
                    <button
                      className="party-detail-address-toggle"
                      type="button"
                      onClick={() => setShowShippingDetailedAddress((show) => !show)}
                    >
                      {showShippingDetailedAddress ? "Hide Detailed Address" : "Show Detailed Address"}
                    </button>
                    {showShippingDetailedAddress && renderDetailedAddress("shippingAddress")}
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === "Credit & Balance" && (
            <div className="party-credit-balance-fields">
              <div className="party-credit-balance-row">
                <label>
                  Opening Balance
                  <input
                    type="number"
                    value={party.openingBalance}
                    onChange={(event) => updateParty("openingBalance", event.target.value)}
                  />
                </label>
                <label>
                  As Of Date
                  <span className="party-date-input">
                    <input
                      type="date"
                      aria-label="Balance as of"
                      value={party.balanceAsOf}
                      onChange={(event) => updateParty("balanceAsOf", event.target.value)}
                    />
                    <CalendarDays size={16} />
                  </span>
                </label>
              </div>
              <div className="party-credit-limit-control">
                <strong>Credit Limit <Info size={14} /></strong>
                <div className="party-credit-limit-options">
                  <span className={party.creditLimitUnlimited ? "selected" : ""}>No Limit</span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Credit limit"
                    aria-checked={!party.creditLimitUnlimited}
                    onClick={() => updateParty("creditLimitUnlimited", !party.creditLimitUnlimited)}
                  >
                    <span />
                  </button>
                  <span className={!party.creditLimitUnlimited ? "selected" : ""}>Custom Limit</span>
                </div>
                {!party.creditLimitUnlimited && (
                  <input
                    type="number"
                    min="0"
                    aria-label="Credit Limit"
                    placeholder="Credit Limit"
                    value={party.creditLimit}
                    onChange={(event) => updateParty("creditLimit", event.target.value)}
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === "Additional Fields" && (
            <div className="party-additional-fields">
              {party.additionalFields.map((field, index) => (
                <div className="party-additional-field-row" key={`additional-field-${index + 1}`}>
                  <input
                    type="checkbox"
                    aria-label={`Enable additional field ${index + 1}`}
                    checked={field.enabled}
                    onChange={(event) => {
                      const additionalFields = party.additionalFields.map((current, currentIndex) => (
                        currentIndex === index ? { ...current, enabled: event.target.checked } : current
                      ));
                      updateParty("additionalFields", additionalFields);
                    }}
                  />
                  <input
                    aria-label={`Additional Field ${index + 1} Name`}
                    placeholder={`Additional Field ${index + 1} Name`}
                    value={field.name}
                    onChange={(event) => {
                      const additionalFields = party.additionalFields.map((current, currentIndex) => (
                        currentIndex === index ? { ...current, name: event.target.value } : current
                      ));
                      updateParty("additionalFields", additionalFields);
                    }}
                  />
                  {index === 3 && (
                    <select
                      aria-label="Additional Field 4 Type"
                      value={field.type}
                      onChange={(event) => {
                        const additionalFields = party.additionalFields.map((current, currentIndex) => (
                          currentIndex === index ? { ...current, type: event.target.value } : current
                        ));
                        updateParty("additionalFields", additionalFields);
                      }}
                    >
                      <option value="Date">dd/mm/yy</option>
                      <option value="Text">Text</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === "GST & Address" && (
            <div className="party-inline-actions">
              <button type="button" onClick={onClose}>Cancel</button>
              <button type="button" onClick={() => submit()}>Save</button>
            </div>
          )}
        </form>

        <footer className="party-modal-footer">
          <button className="party-save-new" type="button" onClick={() => submit(true)}>
            Save &amp; New
          </button>
          <button className="party-save" type="button" onClick={() => submit()}>
            Save
          </button>
        </footer>
      </section>
    </div>
  );
}

function PartiesPage() {
  const [partyState, setPartyState] = useState({ parties: [], selectedId: null, storageError: "" });
  const { parties, selectedId, storageError: partyStorageError } = partyState;
  const [search, setSearch] = useState("");
  const [transactionSearch, setTransactionSearch] = useState("");
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listParties({}, controller.signal)
      .then((result) => {
        const loadedParties = result.data.map((party) => ({
          ...party,
          amount: Number(party.balance || 0).toFixed(2),
          transactions: [],
        }));
        setPartyState({
          parties: loadedParties,
          selectedId: loadedParties[0]?.id ?? null,
          storageError: "",
        });
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setPartyState((previous) => ({ ...previous, storageError: error.message }));
        }
      });
    return () => controller.abort();
  }, []);

  const visibleParties = useMemo(
    () => parties.filter((party) => party.name.toLowerCase().includes(search.toLowerCase())),
    [parties, search],
  );
  const selectedParty = parties.find((party) => party.id === selectedId);

  const saveParty = async (party, keepOpen) => {
    try {
      const payload = {
        ...party,
        additionalFields: party.additionalFields
          .filter((field) => field.enabled && field.name.trim())
          .map(({ name }) => ({ name: name.trim(), value: "" })),
      };
      const savedParty = await createParty(payload);
      const newParty = {
        ...savedParty,
        amount: Number(savedParty.balance || 0).toFixed(2),
        transactions: [],
      };
      setPartyState((previous) => ({
        ...previous,
        parties: [...previous.parties, newParty],
        selectedId: newParty.id,
        storageError: "",
      }));
      setPartyModalError("");
      if (!keepOpen) setIsAddPartyOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  return (
    <div className="parties-page">
      <header className="parties-page-header">
        <button className="parties-page-title">
          Parties <ChevronDown size={17} />
        </button>
        <div className="parties-header-actions">
          <button className="add-party-button" onClick={() => { setPartyModalError(""); setIsAddPartyOpen(true); }}>
            <Plus size={17} /> Add Party
          </button>
          <button className="party-header-icon" aria-label="Party settings"><Settings size={19} /></button>
          <button className="party-header-icon" aria-label="More party actions"><MoreVertical size={19} /></button>
        </div>
      </header>

      {partyStorageError && <p className="party-storage-error" role="alert">{partyStorageError}</p>}
      <div className="parties-workspace">
        <aside className="party-list-panel">
          <label className="party-list-search">
            <Search size={17} />
            <input
              placeholder="Search Party Name"
              aria-label="Search Party Name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="party-list-table-heading">
            <span>Party Name</span>
            <button type="button" aria-label="Filter parties"><Filter size={14} /></button>
            <span>Amount</span>
          </div>
          <div className="party-list-rows">
            {visibleParties.map((party) => (
              <button
                className={`party-list-row${selectedId === party.id ? " selected" : ""}`}
                key={party.id}
                onClick={() => setPartyState((previous) => ({ ...previous, selectedId: party.id }))}
              >
                <span>{party.name}</span>
                <span>{party.amount}</span>
              </button>
            ))}
            {visibleParties.length === 0 && <p className="party-empty-list">No parties found.</p>}
          </div>
          <div className="party-contacts-card">
            <span className="party-contacts-icon"><Phone size={19} /></span>
            <p>Use contacts from your Phone or Gmail to <strong>quickly create parties.</strong></p>
            <ChevronDown size={16} />
          </div>
        </aside>

        <section className="party-details-panel">
          <header className="party-profile-header">
            <div className="party-profile-name">
              <h1>{selectedParty?.name || "Select a party"}</h1>
              {selectedParty && <button aria-label="Edit party"><Pencil size={16} /></button>}
            </div>
            <div className="party-profile-actions">
              <button className="party-chat-action" aria-label="Send message"><MessageCircle size={16} /></button>
              <button className="party-whatsapp-action" aria-label="WhatsApp"><MessageCircle size={17} /></button>
              <button className="party-call-action" aria-label="Call party"><Phone size={17} /></button>
            </div>
          </header>

          <section className="party-transactions">
            <div className="party-transactions-heading">
              <h2>Transactions</h2>
              <label className="party-transaction-search">
                <Search size={18} />
                <input
                  aria-label="Search party transactions"
                  value={transactionSearch}
                  onChange={(event) => setTransactionSearch(event.target.value)}
                />
              </label>
              <button aria-label="Print transactions"><Printer size={18} /></button>
              <button aria-label="Export transactions"><FileSpreadsheet size={18} /></button>
            </div>
            <div className="party-transactions-table-wrap">
              <table className="party-transactions-table">
                <thead>
                  <tr>
                    {["Type", "Number", "Date", "Total", "Balance"].map((heading) => (
                      <th key={heading}>
                        {heading}
                        <Filter size={13} />
                      </th>
                    ))}
                  </tr>
                </thead>
              </table>
            </div>
            <div className="party-no-transactions">
              <div className="party-empty-illustration">
                <FileSpreadsheet size={37} />
              </div>
              <h3>No Transactions to show</h3>
              <p>You haven’t added any transactions yet.</p>
            </div>
          </section>
        </section>
      </div>

      {isAddPartyOpen && (
        <PartyModal
          onClose={() => setIsAddPartyOpen(false)}
          onSave={saveParty}
          error={partyModalError}
        />
      )}
    </div>
  );
}

export default PartiesPage;
