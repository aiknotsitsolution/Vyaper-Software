import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Download,
  Heart,
  ImagePlus,
  Image as ImageIcon,
  Search,
  Share2,
  TrendingUp,
  X,
} from "lucide-react";
import { getBusinesses } from "@/features/businesses/businessApi";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";
import { shareViaWhatsApp } from "@/shared/utils/sharing";
import { resizeImageForUpload } from "@/shared/utils/imageUpload";
import "./marketing.css";

const templateData = [
  {
    id: "good-morning",
    category: "Greetings",
    title: "Good Morning",
    image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85",
    text: "Good Morning",
    additional: "Start your day with balanced books and bright prospects.",
  },
  {
    id: "good-morning-two",
    category: "Greetings",
    title: "Good Morning",
    image: "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=900&q=85",
    text: "Good Morning",
    additional: "A bright beginning for every opportunity.",
  },
  {
    id: "good-thought-two",
    category: "Greetings",
    title: "Good Thoughts",
    image: "https://images.unsplash.com/photo-1497366858526-1e6e451f33e4?auto=format&fit=crop&w=900&q=85",
    text: "Good Thoughts",
    additional: "Let every thought move your business forward.",
  },
  {
    id: "good-night-two",
    category: "Greetings",
    title: "Good Night",
    image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=85",
    text: "Good Night",
    additional: "End the day with a clear mind.",
  },
  {
    id: "motivation-two",
    category: "Trending",
    title: "Motivation",
    image: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=85",
    text: "Build your future",
    additional: "Consistency creates extraordinary results.",
  },
  {
    id: "good-thought",
    category: "Greetings",
    title: "Good Thoughts",
    image: "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=900&q=85",
    text: "Suprabhat",
    additional: "A fresh thought for a productive day.",
  },
  {
    id: "good-night",
    category: "Greetings",
    title: "Good Night",
    image: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=85",
    text: "Good Night",
    additional: "Rest well. Tomorrow brings new opportunities.",
  },
  {
    id: "motivation",
    category: "Greetings",
    title: "Motivation",
    image: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85",
    text: "New goals. New growth.",
    additional: "Keep moving forward with confidence.",
  },
  {
    id: "business-growth",
    category: "Business",
    title: "Business Growth",
    image: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=85",
    text: "Grow your business",
    additional: "Smart tools for smarter decisions.",
  },
  {
    id: "special-offer",
    category: "Offers",
    title: "Special Offer",
    image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=85",
    text: "Special offer",
    additional: "Flat 10% discount on selected services.",
  },
];

const categoryFilters = {
  Greetings: ["All", "Good Morning", "Good Thoughts", "Good Night", "Motivation"],
  Trending: ["All", "Motivation", "Business Growth"],
  Business: ["All", "Business Growth", "Special Offer"],
  Offers: ["All", "Special Offer"],
};

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function downloadTemplate(template, values) {
  const logo = values.logoUrl
    ? `<image href="${escapeXml(values.logoUrl)}" x="850" y="72" width="130" height="130" preserveAspectRatio="xMidYMid meet"/>`
    : "";
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">
      <rect width="1080" height="1080" fill="#f6ead9"/>
      ${logo}
      <text x="540" y="470" text-anchor="middle" font-family="Arial" font-size="78" font-weight="700" fill="#27334a">${escapeXml(values.text)}</text>
      <text x="540" y="560" text-anchor="middle" font-family="Arial" font-size="34" fill="#586274">${escapeXml(values.additional)}</text>
      <text x="540" y="940" text-anchor="middle" font-family="Arial" font-size="30" fill="#27334a">${escapeXml(values.businessName)}</text>
      <text x="540" y="990" text-anchor="middle" font-family="Arial" font-size="26" fill="#586274">${escapeXml(values.contactNumber)}</text>
    </svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${template.id}-template.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function MarketingToolsPage() {
  const [tab, setTab] = useState("Greetings");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const logoInput = useRef(null);
  const [logoError, setLogoError] = useState("");
  const [values, setValues] = useState({
    businessName: "Your Business",
    contactPerson: "",
    contactNumber: "",
    additional: "",
    text: "",
    logoUrl: "",
  });

  useEffect(() => {
    let active = true;
    getBusinesses()
      .then((businesses) => {
        if (!active) return;
        const activeId = getActiveBusinessId();
        const business = businesses.find((entry) => entry.id === activeId) || businesses[0];
        setValues((current) => ({
          ...current,
          businessName: business?.name || current.businessName,
          logoUrl: business?.logoUrl || current.logoUrl,
        }));
      })
      .catch((error) => {
        if (active) setLogoError(error.message || "Business details could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  const templates = useMemo(() => templateData.filter((template) => {
    const tabMatches = template.category === tab;
    const categoryMatches = category === "All" || template.title === category;
    const queryMatches = `${template.title} ${template.text}`.toLowerCase().includes(query.toLowerCase());
    return tabMatches && categoryMatches && queryMatches;
  }), [category, query, tab]);

  const selectTab = (nextTab) => {
    setTab(nextTab);
    setCategory("All");
  };

  const openTemplate = (template) => {
    setSelected(template);
    setValues((current) => ({
      ...current,
      additional: template.additional,
      text: template.text,
    }));
  };

  const updateValue = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  const chooseLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoError("");
    try {
      const logoUrl = await resizeImageForUpload(file, { maxWidth: 480, maxHeight: 480 });
      updateValue("logoUrl", logoUrl);
    } catch (error) {
      setLogoError(error.message || "The selected business logo could not be processed.");
    }
  };

  return (
    <main className="marketing-page">
      <header className="marketing-heading">
        <div>
          <span className="marketing-eyebrow">Grow your business</span>
          <h1>WhatsApp Marketing</h1>
        </div>
      </header>

      <nav className="marketing-tabs" aria-label="Marketing categories">
        <button type="button" className={tab === "Greetings" ? "active" : ""} onClick={() => selectTab("Greetings")}><Heart size={18} /> Greetings</button>
        <button type="button" className={tab === "Trending" ? "active" : ""} onClick={() => selectTab("Trending")}><TrendingUp size={18} /> Trending</button>
        <button type="button" className={tab === "Business" ? "active" : ""} onClick={() => selectTab("Business")}><ImageIcon size={18} /> Business</button>
        <button type="button" className={tab === "Offers" ? "active" : ""} onClick={() => selectTab("Offers")}><Share2 size={18} /> Offers</button>
      </nav>

      <div className="marketing-toolbar">
        <div className="marketing-filters">
          {categoryFilters[tab].map((item) => (
            <button
              type="button"
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="marketing-search">
          <Search size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search templates" />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={16} /></button>}
        </label>
      </div>

      <section className="marketing-grid" aria-label="Marketing templates">
        {templates.map((template) => (
          <article className="marketing-template-card" key={template.id}>
            <img src={template.image} alt="" />
            <div className="marketing-template-copy">
              <strong>{template.text}</strong>
              <span>{template.additional}</span>
            </div>
            <button type="button" aria-label={`Open ${template.title}`} onClick={() => openTemplate(template)}>
              <ArrowRight size={18} />
            </button>
          </article>
        ))}
      </section>

      {selected && (
        <div className="marketing-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}>
          <section className="marketing-modal" role="dialog" aria-modal="true" aria-labelledby="marketing-modal-title">
            <header>
              <h2 id="marketing-modal-title">Share &amp; Download Template</h2>
              <button type="button" aria-label="Close" onClick={() => setSelected(null)}><X size={22} /></button>
            </header>
            <div className="marketing-modal-layout">
              <div className="marketing-form">
                <div className="marketing-logo-field">
                  <span>Business logo</span>
                  <button type="button" onClick={() => logoInput.current?.click()}>
                    {values.logoUrl
                      ? <img src={values.logoUrl} alt="Business logo preview" />
                      : <><ImagePlus size={22} /> Add logo</>}
                  </button>
                  <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} hidden />
                  {logoError && <small role="alert">{logoError}</small>}
                </div>
                <label>Business name<input value={values.businessName} onChange={(event) => updateValue("businessName", event.target.value)} /></label>
                <label>Contact person<input value={values.contactPerson} onChange={(event) => updateValue("contactPerson", event.target.value)} /></label>
                <label>Contact number<input value={values.contactNumber} onChange={(event) => updateValue("contactNumber", event.target.value)} /></label>
                <label>Additional text<textarea value={values.additional} onChange={(event) => updateValue("additional", event.target.value)} /></label>
                <label>WhatsApp text<textarea value={values.text} onChange={(event) => updateValue("text", event.target.value)} /></label>
              </div>
              <div className="marketing-preview">
                <div className="marketing-preview-art" style={{ backgroundImage: `url("${selected.image}")` }}>
                  {values.logoUrl && (
                    <img className="marketing-preview-logo" src={values.logoUrl} alt="" />
                  )}
                  <div>
                    <strong>{values.text || selected.text}</strong>
                    <span>{values.additional}</span>
                  </div>
                  <footer>
                    <span>{values.businessName}</span>
                    <span>{values.contactNumber}</span>
                  </footer>
                </div>
                <div className="marketing-modal-actions">
                  <button type="button" onClick={() => downloadTemplate(selected, values)}><Download size={17} /> Download Image</button>
                  <button type="button" onClick={() => shareViaWhatsApp(`${values.text}\n${values.additional}\n${values.businessName} ${values.contactNumber}`)}>
                    <Share2 size={17} /> Share on WhatsApp
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
