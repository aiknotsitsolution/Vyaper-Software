import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Globe2,
  MapPin,
  MessageSquareText,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Store,
} from "lucide-react";
import { getBusinesses } from "@/features/businesses/businessApi";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";
import {
  completeGoogleProfileOAuth,
  getGoogleProfileSetup,
  saveGoogleProfileSetup,
  startGoogleProfileOAuth,
} from "./googleProfileApi";
import "./google-profile.css";

const benefits = [
  "Make your business visible in Google Search",
  "Help nearby customers find you on Maps",
  "Show your hours, phone, and location clearly",
];

const businessTypes = [
  { id: "online", title: "Online retail", text: "Customers can purchase products through your website" },
  { id: "local", title: "Local store", text: "Customers can visit your business in person" },
  { id: "service", title: "Service", text: "Your business makes visits to customers" },
];

const categories = [
  "Food & drink", "Shopping", "Services", "Hotels & lodging", "Outdoors & recreation",
  "Religion", "Office & industrial", "Residential", "Education", "Health & medicine",
];

const existingBusinesses = [
  { name: "Theobroma Bakery and Cake Shop - DB City Mall,", address: "1st Floor, Central Atrium, DB City, South Side, DB City Mall Zone-1, Maharana Pratap Nagar, Bhopal 086282 91981" },
  { name: "Taste of India | Veg Restaurant Caterer Bhopal", address: "L1, Radhakrishna Shopping Complex, Near Sargam Cinema, Zone-II, Maharana Pratap Nagar, Bhopal 0755 427 2290" },
  { name: "Amer Bakery Hut", address: "209, Near Hotel Nisarga, Zone-I, Maharana Pratap Nagar, Bhopal 084484 40914" },
  { name: "Fluffy Bakes", address: "Gautam Nagar, Govindpura, Bhopal 097524 46126" },
];

function GoogleWordmark() {
  return (
    <span className="google-profile-wordmark" aria-label="Google">
      <span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span>
    </span>
  );
}

function PhoneIllustration() {
  return (
    <div className="google-setup-phone" aria-hidden="true">
      <div className="google-setup-phone-top" />
      <GoogleWordmark />
      <div className="google-setup-search"><Search size={14} /> Search</div>
      <div className="google-setup-card">
        <span><Star size={17} fill="currentColor" /><Star size={17} fill="currentColor" /><Star size={17} fill="currentColor" /></span>
        <div className="google-setup-store"><Store size={52} /></div>
        <div className="google-setup-lines"><i /><i /><i /></div>
      </div>
      <div className="google-setup-actions"><Phone /><MapPin /><MessageSquareText /></div>
    </div>
  );
}

function LanguageSelect() {
  return (
    <button type="button" className="google-setup-language">
      <Globe2 size={17} /> English <ChevronDown size={14} />
    </button>
  );
}

function SetupLayout({ title, subtitle, step, children, onBack, onNext, nextLabel = "Next", canNext = true, saving = false, error = "" }) {
  return (
    <section className="google-setup-page">
      <LanguageSelect />
      <div className="google-setup-layout">
        <aside className="google-setup-visual"><PhoneIllustration /></aside>
        <main className="google-setup-content">
          <header className="google-setup-title">
            {onBack && <button type="button" aria-label="Go back" onClick={onBack}><ArrowLeft size={22} /></button>}
            <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          </header>
          {step && <div className="google-setup-progress"><span style={{ width: `${step * 12.5}%` }} /></div>}
          <div className="google-setup-fields">{children}</div>
          {onNext && (
            <footer className="google-setup-footer">
              {error && <p className="google-setup-error" role="alert">{error}</p>}
              <button type="button" className="google-setup-next" disabled={!canNext || saving} onClick={onNext}>{saving ? "Saving..." : nextLabel}</button>
            </footer>
          )}
        </main>
      </div>
    </section>
  );
}

export default function GoogleProfileManagerPage() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState([]);
  const [category, setCategory] = useState("");
  const [address, setAddress] = useState({ country: "India", street: "", city: "", pincode: "", state: "" });
  const [match, setMatch] = useState("");
  const [pin, setPin] = useState({ x: 54, y: 47 });
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [chat, setChat] = useState("Text message");
  const [contactPhone, setContactPhone] = useState("");
  const [consent, setConsent] = useState({ news: true, surveys: true });
  const [verifyMethod, setVerifyMethod] = useState("phone");
  const [business, setBusiness] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [oauthChecking, setOauthChecking] = useState(false);

  useEffect(() => {
    let active = true;
    getBusinesses()
      .then(async (businesses) => {
        if (!active) return;
        const activeId = getActiveBusinessId();
        const activeBusiness = businesses.find((entry) => entry.id === activeId) || businesses[0];
        if (!activeBusiness) throw new Error("No active business is available.");
        setBusiness(activeBusiness);
        const profile = await getGoogleProfileSetup(activeBusiness.id);
        const saved = profile.setup || {};
        setBusinessName(saved.businessName || activeBusiness.name || "");
        setCategory(saved.category || activeBusiness.category || "");
        setBusinessType(saved.businessType || []);
        setAddress({
          country: saved.address?.country || activeBusiness.address?.country || "India",
          street: saved.address?.street || activeBusiness.address?.line1 || "",
          city: saved.address?.city || activeBusiness.address?.city || "",
          pincode: saved.address?.pincode || activeBusiness.address?.pincode || "",
          state: saved.address?.state || activeBusiness.address?.state || "",
        });
        setPhone(saved.phone || activeBusiness.phone || "");
        setWebsite(saved.website || "");
        setChat(saved.chat || "Text message");
        setContactPhone(saved.contactPhone || activeBusiness.phone || "");
        setVerifyMethod(saved.verifyMethod || "phone");
        setSignedIn(Boolean(profile.connection));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Business details could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state || !business) return;
    const controller = new AbortController();
    completeGoogleProfileOAuth(business.id, code, state, controller.signal)
      .then(() => {
        setSignedIn(true);
        window.history.replaceState({}, "", window.location.pathname);
      })
      .catch((oauthError) => {
        if (oauthError.name !== "AbortError") setError(oauthError.message || "Google sign-in failed.");
      })
      .finally(() => controller.abort());
    return () => controller.abort();
  }, [business]);

  const signInWithGoogle = async () => {
    if (!business) {
      setError("No active business is available.");
      return;
    }
    setOauthChecking(true);
    setError("");
    try {
      const result = await startGoogleProfileOAuth(business.id);
      window.location.assign(result.url);
    } catch (oauthError) {
      setError(oauthError.message || "Google sign-in could not be started.");
      setOauthChecking(false);
    }
  };

  if (!signedIn) {
    return (
      <section className="google-profile-page">
        <header className="google-profile-header">
          <h1>Google Profile Manager</h1>
          <button type="button" aria-label="Settings" onClick={() => navigate("/settings", { state: { from: "/google-profile-manager" } })}><Settings size={20} /></button>
        </header>
        <div className="google-profile-layout">
          <div className="google-profile-visual"><PhoneIllustration /></div>
          <div className="google-profile-content">
            <div className="google-profile-copy">
              <h2>Make your Business Visible<br />on <span>Google</span></h2>
              <p className="google-profile-intro">Create your Google Business Profile in 2 minutes. Help customers find and contact you easily.</p>
              <ul className="google-profile-benefits">{benefits.map((benefit) => <li key={benefit}><Check size={18} /><span>{benefit}</span></li>)}</ul>
              <button type="button" className="google-profile-signin" disabled={oauthChecking} onClick={signInWithGoogle}>
                <span aria-hidden="true">G</span> {oauthChecking ? "Connecting..." : "Sign in with Google"}
              </button>
              {error && <p className="google-profile-signin-message" role="alert">{error}</p>}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const saveSetup = async (nextStep) => {
    if (!business) {
      setError("No active business is available.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const setup = {
        businessName: businessName.trim(),
        category: category.trim(),
        businessType,
        address,
        match,
        pin,
        phone: phone.trim(),
        website: website.trim(),
        chat,
        contactPhone: contactPhone.trim(),
        consent,
        verifyMethod,
        status: nextStep === 10 ? "verification-selected" : "in-progress",
      };
      await saveGoogleProfileSetup(business.id, setup);
      setStep(nextStep);
    } catch (saveError) {
      setError(saveError.message || "The Google profile setup could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const back = () => setStep((current) => Math.max(1, current - 1));
  const next = () => saveSetup(Math.min(10, step + 1));

  if (step === 1) {
    return (
      <SetupLayout title="Start building your Business Profile" subtitle="This will help you get discovered by customers on Google Search and Maps." step={step} onNext={next} canNext={Boolean(businessName.trim() && category.trim())} saving={saving} error={error}>
        <label>Business name*<input value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="Enter a business name" /></label>
        <label>Business category*<input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Please enter the category best describing your business" /></label>
        <p className="google-setup-terms">By continuing, you&apos;re agreeing to the Business Profile Terms of Service. Your profile will be shared with the business manager.</p>
      </SetupLayout>
    );
  }

  if (step === 2) {
    return (
      <SetupLayout title="Choose your business type" subtitle="Select all that apply to your business." step={step} onBack={back} onNext={next} canNext={businessType.length > 0} saving={saving} error={error}>
        <div className="google-setup-type-grid">
          {businessTypes.map((type) => (
            <button type="button" key={type.id} className={businessType.includes(type.id) ? "selected" : ""} onClick={() => setBusinessType((current) => current.includes(type.id) ? current.filter((id) => id !== type.id) : [...current, type.id])}>
              <Store size={27} /><div><strong>{type.title}</strong><span>{type.text}</span></div><span className="google-setup-checkbox">{businessType.includes(type.id) && <Check size={15} />}</span>
            </button>
          ))}
        </div>
      </SetupLayout>
    );
  }

  if (step === 3) {
    return (
      <SetupLayout title="Enter a business category" subtitle="Help customers discover your business by industry." step={step} onBack={back} onNext={next} canNext={Boolean(category)} saving={saving} error={error}>
        <label>Business category*<input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Search for a category" /></label>
        <div className="google-setup-category-list">
          {categories.map((item) => <button type="button" key={item} onClick={() => setCategory(item)}><span>{item}</span><ChevronDown size={17} /></button>)}
        </div>
      </SetupLayout>
    );
  }

  if (step === 4) {
    return (
      <SetupLayout title="Enter your business address" subtitle="Add a location where customers can visit your business in person." step={step} onBack={back} onNext={next} canNext={Boolean(address.street && address.city && address.pincode && address.state)} saving={saving} error={error}>
        <label>Country / region<select value={address.country} onChange={(event) => setAddress({ ...address, country: event.target.value })}><option>India</option><option>United States</option><option>United Kingdom</option></select></label>
        <label>Street address<input value={address.street} onChange={(event) => setAddress({ ...address, street: event.target.value })} /></label>
        <label>City<input value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></label>
        <label>Pincode<input value={address.pincode} onChange={(event) => setAddress({ ...address, pincode: event.target.value })} /></label>
        <label>State<input value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} /></label>
      </SetupLayout>
    );
  }

  if (step === 5) {
    return (
      <SetupLayout title="Is this your business?" subtitle="It looks like your business might already have a Business Profile on Google Search or Maps." step={step} onBack={back} onNext={next} canNext={Boolean(match)} saving={saving} error={error}>
        <div className="google-setup-matches">
          {existingBusinesses.map((item) => (
            <button type="button" key={item.name} className={match === item.name ? "selected" : ""} onClick={() => setMatch(item.name)}>
              <span className="google-setup-radio">{match === item.name && <i />}</span>
              <div><strong>{item.name}</strong><span>{item.address}</span></div>
            </button>
          ))}
        </div>
      </SetupLayout>
    );
  }

  if (step === 6) {
    return (
      <SetupLayout title="Place your pin" subtitle="Review the placement based on your address and adjust it if necessary." step={step} onBack={back} onNext={next} saving={saving} error={error}>
        <div className="google-setup-map" onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setPin({ x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 });
        }}>
          <div className="google-setup-map-road one" /><div className="google-setup-map-road two" /><div className="google-setup-map-road three" />
          <MapPin style={{ left: `${pin.x}%`, top: `${pin.y}%` }} size={44} fill="currentColor" />
          <span>Click map to adjust pin</span>
        </div>
      </SetupLayout>
    );
  }

  if (step === 7) {
    return (
      <SetupLayout title="What contact details do you want to show to customers?" subtitle="Help customers get in touch by including this info on your listing." step={step} onBack={back} onNext={next} canNext={Boolean(phone)} saving={saving} error={error}>
        <label>Phone number<div className="google-setup-phone-field"><span>🇮🇳 +91</span><input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number" /></div></label>
        <label>Website (optional)<input value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
        <label>Add chat (optional)<select value={chat} onChange={(event) => setChat(event.target.value)}><option>Text message</option><option>WhatsApp</option><option>Messenger</option></select></label>
        <label>Contact phone number<div className="google-setup-phone-field"><span>🇮🇳 +91</span><input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} /></div></label>
      </SetupLayout>
    );
  }

  if (step === 8) {
    return (
      <SetupLayout title="Put your business on the map" subtitle="Start connecting with your customers across Google — all in one place." step={step} onBack={back} onNext={next} nextLabel="Continue" saving={saving} error={error}>
        <div className="google-setup-benefit"><MapPin />Get discovered by people in your area</div>
        <div className="google-setup-benefit"><MessageSquareText />Respond to reviews for your business</div>
        <div className="google-setup-benefit"><Store />Manage your business details across Google</div>
        <label className="google-setup-check"><input type="checkbox" checked={consent.news} onChange={(event) => setConsent({ ...consent, news: event.target.checked })} />Get news and tips about how to improve your Business Profile</label>
        <label className="google-setup-check"><input type="checkbox" checked={consent.surveys} onChange={(event) => setConsent({ ...consent, surveys: event.target.checked })} />Get invitations to participate in occasional surveys and pilots</label>
        <p className="google-setup-terms">By continuing, you&apos;re agreeing to the Business Profile Terms of Service. Your apps data will be shared with Business Manager.</p>
      </SetupLayout>
    );
  }

  if (step === 9) {
    return (
      <SetupLayout title="Select a way to get verified" subtitle="Google needs to verify that you manage this business." step={step} onBack={back} onNext={next} nextLabel="Next" saving={saving} error={error}>
      <div className="google-setup-verification">
        <button type="button" className={verifyMethod === "phone" ? "selected" : ""} onClick={() => setVerifyMethod("phone")}><span className="google-setup-radio">{verifyMethod === "phone" && <i />}</span><div><strong>Verify using {phone || "your phone"}</strong><span><Phone size={15} />Get a code sent via text or voice call</span></div></button>
        <button type="button" className={verifyMethod === "photo" ? "selected" : ""} onClick={() => setVerifyMethod("photo")}><span className="google-setup-radio">{verifyMethod === "photo" && <i />}</span><div><strong>Submit a Business Photo</strong><span>Verify ownership with a business photo</span></div></button>
      </div>
      </SetupLayout>
    );
  }

  return (
    <SetupLayout title="Your Google Profile setup is saved" subtitle="The business details are stored in your backend profile and ready for verification." step={10} onBack={back} nextLabel="Done">
      <div className="google-setup-complete"><ShieldCheck size={58} /><strong>{businessName}</strong><span>{category} · {address.city}</span></div>
    </SetupLayout>
  );
}
