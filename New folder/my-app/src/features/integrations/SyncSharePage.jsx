import { useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Info,
  MoreVertical,
  Plus,
  RefreshCw,
  UserRoundPlus,
  X,
} from "lucide-react";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const userRoles = ["Admin", "Accountant", "Staff"];
const introSlides = [
  {
    title: "Give Access To Your Staff",
    description: "Share your company with your staff in a secure manner by assigning roles.",
  },
  {
    title: "Keep Your Team In Sync",
    description: "Work together with your team using the latest business information.",
  },
  {
    title: "Manage Roles With Ease",
    description: "Choose what each team member can see and manage in your business.",
  },
];

function StaffAccessIllustration() {
  return (
    <svg className="sync-share-illustration" viewBox="0 0 360 330" role="img" aria-label="Illustration of staff access cards">
      <circle cx="180" cy="164" r="137" fill="#f3f3f4" />
      <circle cx="294" cy="44" r="19" fill="#dedede" />
      <circle cx="37" cy="96" r="9" fill="#dedede" />
      <circle cx="291" cy="284" r="11" fill="#dedede" />
      <path d="M75 100 243 100 222 253 54 253Z" fill="#283a4b" />
      <path d="M69 94 237 94 216 246 48 246Z" fill="#fff" stroke="#667786" strokeWidth="2" />
      <path d="M92 218c3-29 26-40 54-40h25c23 0 36 11 47 30l-18 37H91Z" fill="#ffdca8" stroke="#455769" strokeWidth="2" />
      <path d="M124 170c-2-10-2-23 0-34 2-16 13-27 28-27 17 0 27 13 27 31 0 16-8 29-20 33l-1 18-31-3Z" fill="#fff" stroke="#455769" strokeWidth="2" />
      <path d="M123 139c-2-20 9-36 26-37 8 0 13 3 19 9 8-2 12 1 14 7l-6 7c2 14-1 22-4 27-1-8-4-15-9-21-9 5-23 4-36 0Z" fill="#293d51" />
      <path d="M146 148h2m17 0h2m-13 12 7 2" stroke="#293d51" strokeWidth="2" strokeLinecap="round" />
      <path d="M145 174v-8m19 7-1-8m-38 27-3 54m59-51 26 35 31-53" fill="none" stroke="#455769" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M229 180c12-12 22-27 30-40 3-5 10-3 9 3l-8 20" fill="#fff" stroke="#455769" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2].map((card) => (
        <g key={card} transform={`translate(${258 - card * 7} ${88 + card * 74})`}>
          <path d="M5 0h61l-7 58H-2Z" fill="#283a4b" />
          <path d="M0 0h61l-7 54H-7Z" fill="#fff" stroke="#687887" strokeWidth="1.5" />
          <circle cx="29" cy="16" r="10" fill="#eaf4fb" />
          <circle cx="29" cy="14" r="4" fill="#b7d9f0" />
          <path d="M21 25c2-6 14-6 16 0" fill="#b7d9f0" />
          <path d="M16 36h27m-27 5h20" stroke="#d7dce0" strokeWidth="3" strokeLinecap="round" />
          <rect x="39" y="33" width="13" height="7" rx="3.5" fill={card === 0 ? "#1687f5" : "#cfd4d9"} />
        </g>
      ))}
    </svg>
  );
}

function UserFields({ values, onChange, layout, firstNameRef }) {
  return (
    <div className={`sync-user-fields ${layout}`}>
      <label>
        <span>Full Name <b>*</b></span>
        <input
          ref={firstNameRef}
          autoComplete="name"
          value={values.name}
          onChange={(event) => onChange("name", event.target.value)}
          required
        />
      </label>
      <label className="sync-user-contact">
        <span>Phone Number or Email <b>*</b></span>
        <input
          autoComplete="email"
          value={values.contact}
          onChange={(event) => onChange("contact", event.target.value)}
          required
        />
        <small><Info size={14} />User will receive an invite on this number or email.</small>
      </label>
      <label>
        <span>User Role <b>*</b></span>
        <select value={values.role} onChange={(event) => onChange("role", event.target.value)} required>
          <option value="">Select User Role</option>
          {userRoles.map((role) => <option key={role}>{role}</option>)}
        </select>
      </label>
    </div>
  );
}

export default function SyncSharePage() {
  const { confirm, dialog } = useConfirmDialog();
  const [enabled, setEnabled] = useState(false);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [introSlide, setIntroSlide] = useState(0);
  const [showNextStep, setShowNextStep] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [values, setValues] = useState({ name: "", contact: "", role: "" });
  const nameInputRef = useRef(null);
  const contactIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.contact.trim()) ||
    /^\+?[\d\s()-]{10,}$/.test(values.contact.trim());
  const canAddUser = Boolean(values.name.trim() && contactIsValid && values.role);
  const currentIntroSlide = introSlides[introSlide];

  const updateValue = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFormMessage("");
  };

  const openAddUser = () => {
    setAddUserOpen(true);
    setFormMessage("");
    window.setTimeout(() => nameInputRef.current?.focus(), 0);
  };

  const requestCloseAddUser = async () => {
    if (await confirm({
      title: "Discard User Details?",
      message: "Your unsaved user details will be lost.",
      confirmLabel: "Discard details",
      destructive: true,
    })) {
      setAddUserOpen(false);
    }
  };

  const submitUser = (event) => {
    event.preventDefault();
    if (!canAddUser) return;
    setFormMessage("Invitations are unavailable until the sync service is connected.");
  };

  if (!enabled) {
    return (
      <section className="sync-share-page">
        <header className="sync-share-heading">
          <h1>Sync &amp; Share <Crown size={21} aria-hidden="true" /></h1>
        </header>
        <div className="sync-share-intro-panel">
          <div className="sync-share-intro-content">
            <StaffAccessIllustration />
            <h2>{currentIntroSlide.title}</h2>
            <p>{currentIntroSlide.description}</p>
            <div className="sync-share-carousel" aria-label={`Introduction slide ${introSlide + 1} of ${introSlides.length}`}>
              <button
                type="button"
                aria-label="Previous introduction slide"
                disabled={introSlide === 0}
                onClick={() => setIntroSlide((slide) => Math.max(0, slide - 1))}
              >
                <ChevronLeft size={20} />
              </button>
              {introSlides.map((slide, index) => (
                <button
                  type="button"
                  className={`sync-share-dot${index === introSlide ? " active" : ""}`}
                  aria-label={`Show introduction slide ${index + 1}`}
                  aria-pressed={index === introSlide}
                  key={slide.title}
                  onClick={() => setIntroSlide(index)}
                />
              ))}
              <button
                type="button"
                aria-label="Next introduction slide"
                disabled={introSlide === introSlides.length - 1}
                onClick={() => setIntroSlide((slide) => Math.min(introSlides.length - 1, slide + 1))}
              >
                <ChevronRight size={20} />
              </button>
            </div>
            <button type="button" className="sync-enable-button" onClick={() => setEnabled(true)}>
              Enable Sync
            </button>
            <small>*You&apos;re logged in with 9876543210</small>
          </div>
        </div>
      </section>
    );
  }

  if (addUserOpen) {
    return (
      <section className="sync-add-user-page">
        {dialog}
        <header className="sync-add-user-heading">
          <h1>Add User</h1>
          <button type="button" aria-label="Close Add User" onClick={requestCloseAddUser}>
            <X size={22} />
          </button>
        </header>
        <form className="sync-add-user-form" onSubmit={submitUser}>
          <h2>Enter User Details to Add User Role</h2>
          <UserFields values={values} onChange={updateValue} layout="standalone" firstNameRef={nameInputRef} />
          <div className="sync-add-user-rule" />
          {formMessage && <p className="sync-add-user-message" role="status">{formMessage}</p>}
          <footer>
            <button type="submit" disabled={!canAddUser}>Add User</button>
          </footer>
        </form>
      </section>
    );
  }

  return (
    <section className="sync-share-page">
      <header className="sync-share-heading">
        <h1>Sync &amp; Share <Crown size={21} aria-hidden="true" /></h1>
        <div className="sync-share-heading-actions">
          <button
            type="button"
            className="sync-refresh-button"
            aria-label="Refresh sync status"
            onClick={() => {
              setRefreshMessage("Sync status is up to date.");
              window.setTimeout(() => setRefreshMessage(""), 3000);
            }}
          >
            <RefreshCw size={19} />
          </button>
          <button type="button" className="sync-add-users-button" onClick={openAddUser}>
            <Plus size={20} /> Add Users
          </button>
        </div>
      </header>
      <div className="sync-share-enabled-content">
        <section className="sync-linked-number" aria-label="Linked account">
          <div>
            <span>Currently logged in with the following number:</span>
            <strong>9876543210 <Check size={16} aria-label="Connected" /></strong>
          </div>
          <div className="sync-linked-actions">
            {refreshMessage && <span role="status">{refreshMessage}</span>}
            <button
              type="button"
              aria-label="More linked account options"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MoreVertical size={19} />
            </button>
            {menuOpen && <div className="sync-account-menu">Sync is enabled for this account</div>}
          </div>
        </section>
        {showNextStep && (
          <aside className="sync-next-step">
            <UserRoundPlus size={34} aria-hidden="true" />
            <div>
              <strong>Next Step : Add Users</strong>
              <span>Now, add users and assign them relevant roles to add or manage Business.</span>
            </div>
            <button type="button" aria-label="Dismiss next step" onClick={() => setShowNextStep(false)}>
              <X size={21} />
            </button>
          </aside>
        )}
        <section className="sync-inline-user">
          <h2>Add User</h2>
          <form onSubmit={submitUser}>
            <h3>Enter User Details to Add User Role</h3>
            <UserFields values={values} onChange={updateValue} layout="inline" />
            <button type="submit" disabled={!canAddUser}>Add User</button>
          </form>
          <div className="sync-inline-user-rule" />
          {formMessage && <p className="sync-add-user-message" role="status">{formMessage}</p>}
        </section>
      </div>
    </section>
  );
}
