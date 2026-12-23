import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Box,
  Check,
  ChevronRight,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShoppingBag,
  Settings,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const STORAGE_KEY = "vyapar-online-store";
const DEFAULT_STORE = {
  created: false,
  name: "Aditya Events",
  description: "Add description",
  error: "",
};

function readStore() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_STORE;
    const value = JSON.parse(stored);
    if (!value || typeof value !== "object") throw new Error("Saved store information is invalid.");
    return { ...DEFAULT_STORE, ...value, error: "" };
  } catch {
    return {
      ...DEFAULT_STORE,
      error: "Online store information could not be loaded from this browser.",
    };
  }
}

export default function OnlineStorePage() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [store, setStore] = useState(readStore);
  const [notice, setNotice] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [draftName, setDraftName] = useState(store.name);
  const [draftDescription, setDraftDescription] = useState(store.description);
  const requestClose = async () => {
    if (await confirm({
      title: "Close Store Editor?",
      message: "Your unsaved store information will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setEditOpen(false);
  };

  const createStore = () => {
    const nextStore = { ...store, created: true, error: "" };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      setStore(nextStore);
    } catch {
      setStore((current) => ({
        ...current,
        error: "The online store could not be created. Check available browser storage and try again.",
      }));
    }
  };

  const saveStoreInfo = () => {
    const nextStore = {
      ...store,
      name: draftName.trim() || DEFAULT_STORE.name,
      description: draftDescription.trim(),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      setStore(nextStore);
      setEditOpen(false);
      setNotice("Store information updated.");
    } catch {
      setStore((current) => ({
        ...current,
        error: "Store information could not be saved. Check available browser storage and try again.",
      }));
    }
  };

  const shareStore = () => {
    setNotice("Share your online store: vyaparapp.in/store/adityaevents");
  };

  if (!store.created) {
    return (
      <section className="online-store-page">
        <header className="online-store-page-heading">
          <h1>My Online Store</h1>
          <button type="button" className="online-store-header-button" onClick={createStore}>
            <Plus size={19} /> Create Online Store
          </button>
        </header>
        {store.error && <p className="online-store-error" role="alert">{store.error}</p>}
        <div className="online-store-showcase">
          <div className="online-store-showcase-column">
            <section className="online-store-hero">
              <div className="online-store-hero-copy">
                <h2>Ab India Karega</h2>
                <p>business online</p>
                <span>938+ Stores created today <span aria-hidden="true">🎉</span></span>
                <button type="button" onClick={createStore}>
                  Make Yours Now <ArrowRight size={19} />
                </button>
              </div>
              <div className="online-store-window" aria-hidden="true">
                <div className="online-store-awning"><i /><i /><i /><i /><i /><i /></div>
                <div className="online-store-shelves">
                  <span><ShoppingBag size={19} /></span>
                  <span><Box size={19} /></span>
                  <span><Store size={19} /></span>
                  <span><ShoppingBag size={19} /></span>
                  <span><Box size={19} /></span>
                  <span><Store size={19} /></span>
                </div>
              </div>
            </section>
            <section className="online-store-benefits" aria-label="Online store benefits">
              <div>
                <span className="online-benefit-icon income"><BarChart3 size={28} /></span>
                <p>Grow<br />Income 10x</p>
              </div>
              <div>
                <span className="online-benefit-icon customers"><Users size={28} /></span>
                <p>Get new<br />customers online</p>
              </div>
              <div>
                <span className="online-benefit-icon orders"><Truck size={28} /></span>
                <p>Get more<br />orders</p>
              </div>
            </section>
          </div>
          <section className="online-store-testimonials">
            <h2>What Vyapar users have said?</h2>
            <article>
              <span className="testimonial-avatar avatar-one">D</span>
              <p>&quot;Vyapar is an excellent billing software with the Online Store feature, I have started generating 40% more sales than before.&quot;<small>Daljeet, Home Produce reseller</small></p>
            </article>
            <article>
              <span className="testimonial-avatar avatar-two">S</span>
              <p>&quot;Online Store is just too good. It helped me extend my business from 1 store to 2 stores.&quot;<small>Sohail, Kirana Shop Owner</small></p>
            </article>
            <article>
              <span className="testimonial-avatar avatar-three">R</span>
              <p>&quot;After sharing the Online Store link, I have started getting orders from customers I didn&apos;t even know.&quot;<small>Rajesh, Distributor</small></p>
            </article>
          </section>
        </div>
      </section>
    );
  }

  return (
    <section className="online-store-page online-store-dashboard">
      <header className="online-store-page-heading">
        <h1>My Online Store</h1>
        <div className="online-store-dashboard-actions">
          <button type="button" className="online-store-header-button" onClick={shareStore}>
            <Share2 size={17} /> Share Online Store
          </button>
          <button type="button" className="online-store-settings-button" aria-label="Online store settings" onClick={() => setEditOpen(true)}>
            <Settings size={19} />
          </button>
        </div>
      </header>

      <div className="online-store-information">
        <span className="online-store-logo"><Store size={20} /></span>
        <div className="online-store-business">
          <strong>{store.name}</strong>
          <span>{store.description || "+ Add description"}</span>
          <a href="https://vyaparapp.in/store/adityaevents" target="_blank" rel="noreferrer">
            https://vyaparapp.in/store/adityaevents
          </a>
        </div>
        <div className="online-store-management-actions">
          <button type="button" onClick={() => setNotice("Store sync completed.")}><RefreshCw size={15} /> Force Sync Up</button>
          <button type="button" onClick={() => setNotice("Store preview is ready to share.")}><Eye size={15} /> Preview</button>
          <button type="button" onClick={() => setEditOpen(true)}><Pencil size={15} /> Edit Store Info</button>
        </div>
      </div>

      <section className="online-store-success-banner">
        <div>
          <strong>Congratulations, You have successfully setup your Online Store.</strong>
          <h2>Share store link with your customer &amp; grow your business upto 10X.</h2>
        </div>
        <button type="button" onClick={shareStore}><Share2 size={17} /> Share Online Store</button>
      </section>

      {notice && (
        <div className="online-store-notice" role="status">
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button>
        </div>
      )}
      {store.error && <p className="online-store-error" role="alert">{store.error}</p>}

      <div className="online-store-stats">
        <section className="online-store-value-card">
          <div className="online-value-summary">
            <p>Order Value Received</p>
            <strong>₹ 0.00</strong>
            <small>Order value converted to Sale<br /><b>₹ 0.00</b></small>
            <strong className="online-value-green">₹ 0.00</strong>
            <small>Order Value Received</small>
          </div>
          <div className="online-value-chart">
            <div className="online-chart-labels"><span>3</span><span>2</span><span>1</span><span>0</span></div>
            <svg viewBox="0 0 170 150" role="img" aria-label="No online order value this week">
              {[25, 55, 85, 115].map((y) => <line key={y} x1="20" x2="165" y1={y} y2={y} />)}
              <line x1="20" x2="20" y1="15" y2="116" className="online-chart-axis" />
              <line x1="20" x2="165" y1="116" y2="116" className="online-chart-axis" />
            </svg>
            <div className="online-chart-days"><span>F</span><span>S</span><span>Su</span><span>M</span><span>T</span><span>W</span><span>Th</span></div>
            <small>Report: From 04 Dec to 10 Dec</small>
          </div>
        </section>
        <section className="online-open-orders-card">
          <div><p>Open Orders</p><strong>0</strong></div>
          <span aria-hidden="true"><FileText size={62} strokeWidth={1.2} /></span>
          <small>No Open Orders</small>
        </section>
        <div className="online-store-side-stats">
          <section><p>Store View</p><strong>0</strong><button type="button" onClick={shareStore}><Share2 size={14} /> Share Store</button></section>
          <section><p>Total Orders</p><strong>0</strong><small>Orders delivered: <b>0 Order</b></small></section>
        </div>
      </div>

      <section className="online-store-quick-actions">
        <h2>Quick Actions</h2>
        <div>
          <button type="button" onClick={() => navigate("/items")}>
            <span className="online-quick-icon items"><Box size={23} /></span>
            <span><strong>Manage Items</strong><small>Total Items added - 0</small></span>
            <ChevronRight size={21} />
          </button>
          <button type="button" onClick={() => navigate("/sale-order")}>
            <span className="online-quick-icon orders"><Truck size={23} /></span>
            <span><strong>Manage Orders</strong><small>Order delivered till date - 0</small></span>
            <ChevronRight size={21} />
          </button>
          <button type="button" onClick={() => setNotice("Store reports will appear here when orders arrive.")}>
            <span className="online-quick-icon reports"><BarChart3 size={23} /></span>
            <span><strong>Store Reports</strong><small>Today&apos;s Sale - ₹ 0.00</small></span>
            <ChevronRight size={21} />
          </button>
        </div>
      </section>

      {dialog}
      {editOpen && (
        <div className="online-store-edit-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) requestClose();
        }}>
          <section className="online-store-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-store-title">
            <header><h2 id="edit-store-title">Edit Store Info</h2><button type="button" aria-label="Close dialog" onClick={requestClose}><X size={18} /></button></header>
            <label>Store name<input value={draftName} onChange={(event) => setDraftName(event.target.value)} /></label>
            <label>Description<input value={draftDescription} onChange={(event) => setDraftDescription(event.target.value)} /></label>
            <button type="button" className="online-store-save-info" onClick={saveStoreInfo}><Check size={16} /> Save changes</button>
          </section>
        </div>
      )}
    </section>
  );
}
