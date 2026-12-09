import { useState } from "react";
import {
  Image,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Play,
  Search,
  Send,
} from "lucide-react";

const slides = [
  {
    title: "Connect with your customers",
    description: "Keep conversations and business updates together in one place.",
  },
  {
    title: "WhatsApp as Usual",
    description: "Keep using WhatsApp's core features just fetch and chat with your business contacts, no new app needed.",
  },
  {
    title: "Share invoices with ease",
    description: "Send invoices, statements and payment updates right in your chats.",
  },
];

const qrCells = Array.from({ length: 19 * 19 }, (_, index) => {
  const row = Math.floor(index / 19);
  const column = index % 19;
  return (row * 11 + column * 7 + row * column) % 5 < 2;
});

function ChatIllustration() {
  return (
    <div className="whatsapp-illustration" aria-hidden="true">
      <div className="chat-window">
        <div className="chat-window-toolbar">
          <div className="mini-search"><Search size={9} /> Search Transactions</div>
          <div className="mini-toolbar-pills"><span /><span /><b>+</b><MoreVertical size={10} /></div>
        </div>
        <div className="chat-window-body">
          <aside className="mini-chat-list">
            <strong>Party Smart Connect</strong>
            <div className="mini-chat-search"><Search size={8} /></div>
            <div className="mini-contact active"><i /> Sumit Enterprises <b>●</b></div>
            <div className="mini-contact"><i /> Aditya Jain</div>
            <div className="mini-contact"><i /> Rakesh Traders</div>
            <div className="mini-contact"><i /> City Store</div>
          </aside>
          <div className="mini-chat-content">
            <div className="mini-chat-title"><i /> Sumit Enterprises <span>✎</span></div>
            <div className="chat-paper">
              <div className="chat-message">Hi, Can you send me my last invoice?</div>
              <div className="invoice-preview">
                <div className="invoice-preview-head">INVOICE <span>PAID</span></div>
                <div className="invoice-preview-lines"><i /><i /><i /><i /></div>
                <small>Date: 25/07/2026</small>
                <small>Amount: ₹10,599/-</small>
              </div>
              <div className="chat-message sent">Sure, sharing it here!</div>
            </div>
            <div className="mini-attachments"><span>Party Statement</span><span>Invoice1.pdf</span><span>Invoice2.pdf</span></div>
            <div className="mini-composer"><Paperclip size={10} /> Type a message <Send size={14} /></div>
          </div>
        </div>
      </div>
      <div className="phone-chat">
        <div className="phone-speaker" />
        <div className="phone-chat-head"><MessageCircle size={12} /> Sumit Enterprises</div>
        <div className="phone-bubble">Hi, Can you send me my last invoice?</div>
        <div className="phone-invoice">
          <Image size={14} />
          <span><i /><i /><i /></span>
          <small>Invoice.pdf</small>
        </div>
        <div className="phone-chat-input"><span>Message</span><Send size={11} /></div>
      </div>
      <span className="confetti confetti-one">✦</span>
      <span className="confetti confetti-two">✦</span>
      <span className="confetti confetti-three">✦</span>
    </div>
  );
}

function QRPreview() {
  return (
    <div className="whatsapp-qr-card" aria-label="QR code preview placeholder">
      <div className="whatsapp-qr-grid" aria-hidden="true">
        {qrCells.map((isDark, index) => (
          <span className={isDark ? "dark" : ""} key={index} />
        ))}
      </div>
      <span className="qr-preview-label">QR preview</span>
    </div>
  );
}

export default function WhatsAppConnectPage() {
  const [activeSlide, setActiveSlide] = useState(1);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  return (
    <section className="whatsapp-connect-page">
      <header className="whatsapp-connect-header">
        <h1>WhatsApp Connect</h1>
        <button type="button" aria-label="Watch WhatsApp Connect guide">
          <Play size={19} />
        </button>
      </header>

      <div className="whatsapp-connect-content">
        <section className="whatsapp-promo-panel">
          <ChatIllustration />
          <div className="whatsapp-promo-copy">
            <h2>{slides[activeSlide].title}</h2>
            <p>{slides[activeSlide].description}</p>
          </div>
          <div className="whatsapp-slide-dots" aria-label="Connect guide slides">
            {slides.map((slide, index) => (
              <button
                type="button"
                key={slide.title}
                aria-label={`Show slide ${index + 1}`}
                aria-current={activeSlide === index ? "step" : undefined}
                className={activeSlide === index ? "active" : ""}
                onClick={() => setActiveSlide(index)}
              />
            ))}
          </div>
        </section>

        <section className="whatsapp-pairing-panel">
          <h2>Scan this QR code</h2>
          <QRPreview />
          <ol className="whatsapp-steps">
            <li>
              <span>1</span>
              <p>Open WhatsApp on your mobile, <strong>tap on <MoreVertical size={13} /> icon</strong></p>
            </li>
            <li>
              <span>2</span>
              <p>Tap <strong>"Linked devices"</strong> to open the QR scanner</p>
            </li>
            <li>
              <span>3</span>
              <p><strong>"Scan the QR code"</strong> on the right side using your phone</p>
            </li>
          </ol>
          <label className="whatsapp-terms">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
            />
            <span>Proceed with <a href="#standard-usage-terms">Standard Usage Terms</a></span>
          </label>
        </section>
      </div>
    </section>
  );
}
