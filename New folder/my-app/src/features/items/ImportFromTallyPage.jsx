import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Cloud, Lightbulb, Monitor, Wifi } from "lucide-react";

const introSlides = [
  {
    title: "Import Company from Tally to Vyapar",
    description: "Migrate your data to Vyapar easily and safely with this utility.",
  },
  {
    title: "Connect your Tally company",
    description: "Keep Tally running while your company data is prepared for migration.",
  },
  {
    title: "Bring your business data to Vyapar",
    description: "Review your company before importing its data.",
  },
];

export default function ImportFromTallyPage() {
  const [step, setStep] = useState("intro");
  const [slide, setSlide] = useState(0);

  return (
    <section className="tally-import-page">
      <header className="tally-import-heading">
        <h1>Import from Tally</h1>
      </header>

      <main className="tally-import-content">
        <button className="tally-connection-indicator" type="button" aria-label="Tally connection status">
          <Wifi size={18} />
        </button>

        {step === "intro" ? (
          <section className="tally-intro-screen" aria-labelledby="tally-intro-title">
            <div className="tally-transfer-illustration" aria-hidden="true">
              <div className="tally-sun" />
              <div className="tally-laptop">
                <div className="tally-laptop-screen">
                  <span className="tally-screen-bar" />
                  <span className="tally-screen-bar" />
                  <span className="tally-screen-bar" />
                </div>
                <span className="tally-laptop-base" />
              </div>
              <div className="tally-folder tally-folder-left"><span>Tally</span></div>
              <div className="tally-folder tally-folder-right"><span>Vyapar</span></div>
              <span className="tally-transfer-arrow" aria-hidden="true">➤</span>
              <div className="tally-hill" />
            </div>
            <h2 id="tally-intro-title">{introSlides[slide].title}</h2>
            <p>{introSlides[slide].description}</p>
            <div className="tally-carousel-controls" aria-label="Import information slides">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => setSlide((current) => (current + introSlides.length - 1) % introSlides.length)}
              >
                <ArrowLeft size={17} />
              </button>
              {introSlides.map((item, index) => (
                <button
                  type="button"
                  key={item.title}
                  className={index === slide ? "active" : ""}
                  aria-label={`Slide ${index + 1}`}
                  aria-current={index === slide ? "step" : undefined}
                  onClick={() => setSlide(index)}
                />
              ))}
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => setSlide((current) => (current + 1) % introSlides.length)}
              >
                <ArrowRight size={17} />
              </button>
            </div>
            <button type="button" className="tally-import-company-button" onClick={() => setStep("connect")}>
              Import Company
            </button>
            <p className="tally-running-tip"><Lightbulb size={18} /> Please keep Tally running in your system</p>
          </section>
        ) : (
          <section className="tally-connect-screen" aria-label="Connect to Tally">
            <nav className="tally-step-indicator" aria-label="Import steps">
              <span className="current"><b>1</b> Connect to Tally</span>
              <i />
              <span><b>2</b> Select Company</span>
              <i />
              <span><b>3</b> Import Data</span>
            </nav>

            <div className="tally-connection-options" role="radiogroup" aria-label="Tally connection type">
              <label className="tally-connection-card selected">
                <input type="radio" name="tally-connection" value="pc" defaultChecked />
                <span className="tally-card-radio" aria-hidden="true"><Check size={12} /></span>
                <span className="tally-option-icon"><Monitor size={43} strokeWidth={1.6} /></span>
                <strong>Tally on PC</strong>
                <span>Tally is locally installed on the same device as Vyapar.</span>
              </label>
              <label className="tally-connection-card unavailable">
                <input type="radio" name="tally-connection" value="browser" disabled />
                <span className="tally-coming-soon">COMING SOON</span>
                <span className="tally-card-radio" aria-hidden="true" />
                <span className="tally-option-icon"><Cloud size={45} strokeWidth={1.6} /></span>
                <strong>Tally on browser</strong>
                <span>Tally is being used on a browser on the same device as Vyapar.</span>
              </label>
            </div>

            <p className="tally-connect-notice" role="status">
              Tally connection is not available in this demo. Keep Tally running on this device to connect.
            </p>
            <footer className="tally-connect-footer">
              <button type="button" onClick={() => setStep("intro")}>Back</button>
              <button type="button" disabled>Continue</button>
            </footer>
          </section>
        )}
      </main>
    </section>
  );
}
