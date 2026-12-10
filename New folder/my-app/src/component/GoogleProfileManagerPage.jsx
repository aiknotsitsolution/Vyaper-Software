import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Clock3, MapPin, Phone, Settings, Star, Store } from "lucide-react";

const benefits = [
  "Make your business visible in Google Search",
  "Help nearby customers find you on Maps",
  "Show your hours, phone, and location clearly",
];

function GoogleWordmark() {
  return (
    <span className="google-profile-wordmark" aria-label="Google">
      <span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span>
    </span>
  );
}

function BusinessProfilePreview() {
  return (
    <div className="google-profile-phone" aria-label="Example Google business profile">
      <div className="google-profile-phone-speaker" />
      <div className="google-profile-phone-screen">
        <GoogleWordmark />
        <div className="google-profile-search">Shree Ganesh Electronics</div>
        <article className="google-profile-business-card">
          <div className="google-profile-shop-art" aria-hidden="true">
            <Star className="google-profile-star" size={40} fill="currentColor" />
            <MapPin className="google-profile-pin" size={34} fill="currentColor" />
            <Store className="google-profile-store" size={60} />
          </div>
          <h2>Shree Ganesh<br />Electronics</h2>
          <p>Mobile Accessories Shop</p>
          <div className="google-profile-detail">
            <MapPin size={16} />
            <span>Gokhale Road, Borivali West,<br />Mumbai 400092</span>
          </div>
          <div className="google-profile-detail">
            <Clock3 size={16} />
            <span>10:00 AM–9:00 PM</span>
          </div>
          <div className="google-profile-detail">
            <Phone size={15} />
            <span>98230 12345</span>
          </div>
        </article>
      </div>
    </div>
  );
}

export default function GoogleProfileManagerPage() {
  const navigate = useNavigate();
  const [signInMessage, setSignInMessage] = useState("");

  return (
    <section className="google-profile-page">
      <header className="google-profile-header">
        <h1>Google Profile Manager</h1>
        <button
          type="button"
          aria-label="Google Profile Manager settings"
          title="Settings"
          onClick={() => navigate("/settings", { state: { from: "/google-profile-manager" } })}
        >
          <Settings size={20} />
        </button>
      </header>

      <div className="google-profile-layout">
        <div className="google-profile-visual">
          <BusinessProfilePreview />
        </div>

        <div className="google-profile-content">
          <div className="google-profile-copy">
            <h2>Make your Business Visible<br />on <span>Google</span></h2>
            <p className="google-profile-intro">
              Create your Google Business Profile in 2 minutes. Help customers find and contact you easily
            </p>
            <ul className="google-profile-benefits">
              {benefits.map((benefit) => (
                <li key={benefit}>
                  <Check size={18} aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="google-profile-signin"
              onClick={() => setSignInMessage("Google sign-in needs OAuth configuration before an account can be connected.")}
            >
              <span aria-hidden="true">G</span>
              Sign in with Google
            </button>
            {signInMessage && <p className="google-profile-signin-message" role="status">{signInMessage}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
