import { useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  CircleHelp,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  Plus,
  Upload,
  Users,
} from "lucide-react";
import { notify } from "@/shared/notifications/toastQueue";
import "./marketing.css";

const plans = [
  { id: "trial", name: "Trial", price: "₹999", duration: "4 Days", views: "10K", leads: "16-22" },
  { id: "starter", name: "Starter", price: "₹1,999", duration: "5 Days", views: "20K", leads: "32-90" },
  { id: "growth", name: "Growth", price: "₹6,999", duration: "17 Days", views: "70K", leads: "114-304", recommended: true },
  { id: "pro", name: "Pro", price: "₹11,999", duration: "30 Days", views: "120K", leads: "220-500" },
];

const tabs = ["Dashboard", "Grow", "Leads", "Integrations"];
const recentAds = [
  "https://images.unsplash.com/photo-1556741533-6e6a62bd8b49?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1556742031-c6961e8560b0?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1556742111-a301076d9d18?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1556742044-3c52d6e88c01?auto=format&fit=crop&w=500&q=80",
  "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=500&q=80",
];
const designerFaq = [
  "What kind of design will be created for my ad?",
  "What will you ask for in the design requirement form?",
  "How much time will it take for designing?",
  "Will you take my approval before finalising the ad image?",
];

export default function SmartAdsPage() {
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [step, setStep] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState("growth");
  const [mediaMode, setMediaMode] = useState("");
  const [uploadedImage, setUploadedImage] = useState("");
  const [location, setLocation] = useState("Pan India");
  const [targetArea, setTargetArea] = useState("");
  const [targeting, setTargeting] = useState("");
  const [ageRange, setAgeRange] = useState([18, 65]);
  const [wholeDay, setWholeDay] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [designerFaqOpen, setDesignerFaqOpen] = useState(0);

  const startWizard = () => setStep(1);
  const next = () => setStep((current) => Math.min(4, current + 1));
  const previous = () => setStep((current) => Math.max(0, current - 1));

  const handleUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setMediaMode("upload");
    setUploadedImage(URL.createObjectURL(file));
  };

  const completePayment = () => {
    notify("Smart Ad ready", `Your ${plans.find((plan) => plan.id === selectedPlan)?.name} campaign is ready for payment.`);
    setStep(0);
  };

  return (
    <main className="smart-ads-page">
      <header className="smart-ads-heading">
        <div>
          <span className="marketing-eyebrow">Marketing automation</span>
          <h1>Smart Ads</h1>
        </div>
        {step === 0 && (
          <button type="button" className="smart-ads-primary" onClick={startWizard}>
            <Plus size={18} /> Create my first ad
          </button>
        )}
      </header>

      {step === 0 ? (
        <>
          <nav className="smart-ads-tabs" aria-label="Smart Ads sections">
            {tabs.map((tab) => (
              <button type="button" key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>
                {tab}
              </button>
            ))}
          </nav>

          {activeTab === "Dashboard" && (
            <>
              <section className="smart-ads-hero">
                <div>
                  <h2>Want more customers?</h2>
                  <p>Get leads on WhatsApp with Smart Ads. No ad experience needed—we&apos;ll handle everything for you.</p>
                  <div className="smart-ads-checks"><span>✓ Reach more customers</span><span>✓ Make more profits</span></div>
                  <button type="button" onClick={startWizard}>Create my first ad now</button>
                </div>
                <div className="smart-ads-steps">
                  <span><b>1</b> Upload your image</span>
                  <span><b>2</b> Select customer locations</span>
                  <span><b>3</b> Publish your ad</span>
                </div>
              </section>

              <section className="smart-ads-overview">
                <h2>Account overview</h2>
                <div className="smart-ads-metrics">
                  <article><span>Campaigns</span><strong>0</strong></article>
                  <article><span>Ad views</span><strong>0</strong></article>
                  <article><span>Ad clicks</span><strong>0</strong></article>
                  <article><span>Ad spends</span><strong>0</strong></article>
                </div>
              </section>

              <section className="smart-ads-report">
                <div>
                  <h2>How ads report will look</h2>
                  <p>Campaign performance and customer leads in one place.</p>
                </div>
                <article>
                  <div className="smart-ads-report-icon"><BarChart3 size={28} /></div>
                  <div><strong>WhatsApp campaign</strong><span>16 Feb to 20 Feb</span></div>
                  <div><b>15,676</b><span>Ad views</span></div>
                  <div><b>105</b><span>WhatsApp leads</span></div>
                </article>
              </section>
            </>
          )}

          {activeTab === "Grow" && (
            <section className="smart-ads-placeholder"><Megaphone size={42} /><h2>Grow with Smart Ads</h2><p>Create campaigns that reach the right customers and improve conversions.</p><button type="button" onClick={startWizard}>Create an ad</button></section>
          )}
          {activeTab === "Leads" && (
            <section className="smart-ads-placeholder"><Users size={42} /><h2>No leads yet</h2><p>Your customer leads will appear here after your campaign starts.</p></section>
          )}
          {activeTab === "Integrations" && (
            <section className="smart-ads-placeholder"><CircleHelp size={42} /><h2>Connect your channels</h2><p>Integrations are ready to help you manage campaigns and customer conversations.</p></section>
          )}
        </>
      ) : (
        <section className="smart-ads-wizard">
          <header className="smart-ads-wizard-heading">
            <button type="button" aria-label="Go back" onClick={previous}><ArrowLeft size={19} /></button>
            <h2>{step === 1 ? "Select Ads Package" : step === 2 ? "Select Media" : step === 3 ? "Set Target Audience & Location" : "Payment Details"}</h2>
            <div className="smart-ads-progress">
              {[1, 2, 3].map((number) => <span key={number} className={number === step ? "active" : ""}>{number}</span>)}
            </div>
          </header>

          {step === 1 && (
            <div className="smart-ads-package-layout">
              <div className="smart-ads-plan-grid">
                {plans.map((plan) => (
                  <article key={plan.id} className={selectedPlan === plan.id ? "selected" : ""}>
                    {plan.recommended && <span className="recommended">Recommended</span>}
                    <h3>{plan.name}</h3>
                    <strong>{plan.price}</strong>
                    <button type="button" onClick={() => setSelectedPlan(plan.id)}>{selectedPlan === plan.id ? "Selected" : "Choose Plan"}</button>
                    <dl><div><dt>Duration</dt><dd>{plan.duration}</dd></div><div><dt>Estimated views</dt><dd>{plan.views}</dd></div><div><dt>Estimated leads</dt><dd>{plan.leads}</dd></div></dl>
                  </article>
                ))}
              </div>
              <aside>
                <h3>Get new customers</h3>
                <p>Reach millions of buyers on Facebook and Instagram and get them on WhatsApp to convert.</p>
                <ul><li>Professional designing</li><li>Content writing</li><li>Campaign report</li><li>Audience targeting</li></ul>
              </aside>
            </div>
          )}

          {step === 2 && (
            mediaMode === "designer" ? (
              <div className="smart-ads-designer-layout">
                <div>
                  <section className="smart-ads-designer-banner">
                    <div>
                      <h3>Get customised design from designers</h3>
                      <p>Our designers will make an impactful marketing image for your business in one working day. After payment, we will talk to you about your business and product/service to create the design.</p>
                    </div>
                    <ImageIcon size={74} />
                  </section>
                  <section className="smart-ads-recent">
                    <h3>Recent ads designed by our designers</h3>
                    <p>These images are designed by our professional designers.</p>
                    <div>{recentAds.map((image, index) => <img key={image} src={image} alt={`Recent ad design ${index + 1}`} />)}</div>
                  </section>
                </div>
                <aside className="smart-ads-faq">
                  <h3>Frequently Asked Questions</h3>
                  {designerFaq.map((question, index) => (
                    <button type="button" key={question} onClick={() => setDesignerFaqOpen(designerFaqOpen === index ? -1 : index)}>
                      <span>{question}</span><ChevronDown size={17} className={designerFaqOpen === index ? "open" : ""} />
                      {designerFaqOpen === index && <small>Our design team will guide you through the requirements and share the final creative for approval.</small>}
                    </button>
                  ))}
                </aside>
              </div>
            ) : (
              <div className="smart-ads-media-layout">
                <div className="smart-ads-media-options">
                  <button type="button" className={mediaMode === "designer" ? "selected" : ""} onClick={() => setMediaMode("designer")}>
                    <ImageIcon size={30} /><strong>Get customised ad image from designers</strong><span>Request Custom Design</span>
                  </button>
                  <label className={mediaMode === "upload" ? "selected" : ""}>
                    <Upload size={30} /><strong>Upload from your mobile gallery</strong><span>Upload File</span>
                    <input type="file" accept="image/*" onChange={handleUpload} />
                  </label>
                </div>
                <aside>
                  <h3>Tips</h3>
                  <p>Ad images drive nearly 70% campaign success.</p>
                  <p>The first 3 seconds decide whether users stop scrolling.</p>
                  {uploadedImage && <img src={uploadedImage} alt="Campaign preview" />}
                </aside>
              </div>
            )
          )}

          {step === 3 && (
            <div className="smart-ads-location-layout">
              <div className="smart-ads-location-form">
                <label>Location<input value={location} onChange={(event) => setLocation(event.target.value)} /></label>
                <label>Target area<div><input value={targetArea} onChange={(event) => setTargetArea(event.target.value)} placeholder="Add target area" /><button type="button" onClick={() => setTargetArea("")}>Add</button></div></label>
                <label>Targeting suggestions (Optional)<input value={targeting} onChange={(event) => setTargeting(event.target.value)} placeholder="Businessmen, parents, food lovers..." /></label>
                <label>Age range <b>{ageRange[0]} - {ageRange[1]}</b><input type="range" min="18" max="65" value={ageRange[1]} onChange={(event) => setAgeRange([18, Number(event.target.value)])} /></label>
                <label className="smart-ads-checkbox"><input type="checkbox" checked={wholeDay} onChange={(event) => setWholeDay(event.target.checked)} /> Whole day</label>
              </div>
              <div className="smart-ads-location-art"><MapPin size={80} /><p>Adding more locations can reduce lead cost by up to 40%.</p></div>
            </div>
          )}

          {step === 4 && (
            <div className="smart-ads-payment-layout">
              <div>
                <h3>Pay using QR</h3>
                {["UPI", "Credit Card", "Debit Card", "Net Banking", "Wallet"].map((method) => (
                  <label key={method}><input type="radio" name="payment" checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} /> {method}</label>
                ))}
              </div>
              <aside>
                <div><span>Total advertising cost</span><strong>{plans.find((plan) => plan.id === selectedPlan)?.price}</strong></div>
                <div><span>Total (including GST)</span><strong>{plans.find((plan) => plan.id === selectedPlan)?.price}</strong></div>
              </aside>
            </div>
          )}

          <footer className="smart-ads-wizard-footer">
            <button type="button" onClick={previous}>Previous</button>
            {step < 4 ? (
              <button type="button" className="smart-ads-primary" onClick={next}>Next <ChevronDown size={16} /></button>
            ) : (
              <button type="button" className="smart-ads-primary" onClick={completePayment}>Proceed to Payment</button>
            )}
          </footer>
        </section>
      )}
    </main>
  );
}
