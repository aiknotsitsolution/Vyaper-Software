import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Plus, Upload, X } from "lucide-react";
import { businessCategories, businessTypes, states } from "@/features/businesses/businessOptions";
import { resizeImageForUpload } from "@/shared/utils/imageUpload";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const initialFields = {
  name: "",
  phone: "",
  gstin: "",
  email: "",
  businessType: "",
  category: "",
  address: "",
  pincode: "",
  state: "",
  description: "",
  logoUrl: "",
  signatureUrl: "",
};

export default function AddFirmModal({ onClose, onCreate }) {
  const { confirm, dialog, isOpen: confirmationOpen } = useConfirmDialog();
  const [fields, setFields] = useState(initialFields);
  const [moreInformation, setMoreInformation] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const logoInput = useRef(null);
  const signatureInput = useRef(null);
  const requestClose = useCallback(async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Add Firm?",
      message: "Your unsaved firm details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  }, [confirm, onClose, saving]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !saving && !confirmationOpen) requestClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [confirmationOpen, requestClose, saving]);

  const updateField = (field, value) => {
    setFields((current) => ({ ...current, [field]: value }));
  };

  const chooseImage = async (event, field, maxWidth, maxHeight) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    try {
      updateField(field, await resizeImageForUpload(file, { maxWidth, maxHeight }));
    } catch (imageError) {
      setError(imageError.message || "The selected image could not be processed.");
    }
  };

  const submitFirm = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onCreate({
        name: fields.name.trim(),
        phone: fields.phone.trim(),
        gstin: fields.gstin.trim(),
        email: fields.email.trim(),
        businessType: fields.businessType,
        category: fields.category,
        address: {
          line1: fields.address.trim(),
          state: fields.state,
          pincode: fields.pincode.trim(),
          country: "India",
        },
        description: fields.description.trim(),
        logoUrl: fields.logoUrl,
        signatureUrl: fields.signatureUrl,
      });
      onClose();
    } catch (createError) {
      setError(createError.message || "The firm could not be created.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="add-firm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) requestClose();
      }}
    >
      {dialog}
      <section className="add-firm-modal" role="dialog" aria-modal="true" aria-labelledby="add-firm-title">
        <header className="add-firm-header">
          <h2 id="add-firm-title">Add Firm</h2>
          <button type="button" aria-label="Close Add Firm" disabled={saving} onClick={requestClose}>
            <X size={20} />
          </button>
        </header>
        <form className="add-firm-form" onSubmit={submitFirm}>
          <div className="add-firm-basic">
            <input
              ref={logoInput}
              className="add-firm-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Upload company logo"
              onChange={(event) => chooseImage(event, "logoUrl", 900, 900)}
            />
            <button type="button" className="add-firm-logo" onClick={() => logoInput.current?.click()}>
              {fields.logoUrl
                ? <img src={fields.logoUrl} alt="Company logo preview" />
                : <><ImagePlus size={25} /><span>Add Logo</span></>}
            </button>
            <div className="add-firm-basic-fields">
              <label>
                <span>Business Name <b>*</b></span>
                <input required autoFocus maxLength={120} value={fields.name} onChange={(event) => updateField("name", event.target.value)} />
              </label>
              {moreInformation && (
                <label>
                  <span>GSTIN</span>
                  <input maxLength={20} value={fields.gstin} onChange={(event) => updateField("gstin", event.target.value)} />
                </label>
              )}
              <label>
                <span>Phone No.</span>
                <input type="tel" maxLength={30} value={fields.phone} onChange={(event) => updateField("phone", event.target.value)} />
                <small>{fields.phone.length}/30</small>
              </label>
              <label>
                <span>Email ID</span>
                <input type="email" maxLength={120} value={fields.email} onChange={(event) => updateField("email", event.target.value)} />
              </label>
            </div>
          </div>

          {moreInformation && (
            <section className="add-firm-more-fields" aria-label="More firm information">
              <h3>Business Details</h3>
              <div className="add-firm-details-grid">
                <div>
                  <label>
                    <span>Business Address</span>
                    <textarea rows={3} maxLength={300} value={fields.address} onChange={(event) => updateField("address", event.target.value)} />
                  </label>
                  <label>
                    <span>Pincode</span>
                    <input inputMode="numeric" maxLength={12} value={fields.pincode} onChange={(event) => updateField("pincode", event.target.value)} />
                  </label>
                  <label>
                    <span>State</span>
                    <select value={fields.state} onChange={(event) => updateField("state", event.target.value)}>
                      <option value="">Select state</option>
                      {states.map((state) => <option key={state}>{state}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Business Description</span>
                    <textarea rows={2} maxLength={160} value={fields.description} onChange={(event) => updateField("description", event.target.value)} />
                  </label>
                </div>
                <div>
                  <label>
                    <span>Business Type</span>
                    <select value={fields.businessType} onChange={(event) => updateField("businessType", event.target.value)}>
                      <option value="">None</option>
                      {businessTypes.map((type) => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Business Category</span>
                    <select value={fields.category} onChange={(event) => updateField("category", event.target.value)}>
                      <option value="">Select category</option>
                      {businessCategories.map((category) => <option key={category}>{category}</option>)}
                    </select>
                  </label>
                  <input
                    ref={signatureInput}
                    className="add-firm-file-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="Upload authorized signature"
                    onChange={(event) => chooseImage(event, "signatureUrl", 1000, 400)}
                  />
                  <div className="add-firm-signature">
                    {fields.signatureUrl
                      ? <img src={fields.signatureUrl} alt="Signature preview" />
                      : <span>Add Signature</span>}
                    <button type="button" onClick={() => signatureInput.current?.click()}>
                      <Upload size={15} /> {fields.signatureUrl ? "Change Signature" : "Upload"}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {error && <p className="add-firm-error" role="alert">{error}</p>}
          <footer className="add-firm-footer">
            <button
              type="button"
              className="add-firm-more-toggle"
              aria-expanded={moreInformation}
              onClick={() => setMoreInformation((open) => !open)}
            >
              <Plus size={16} /> {moreInformation ? "Less Information" : "More Information"}
            </button>
            <button type="submit" className="add-firm-save" disabled={saving}>
              {saving && <LoadingIndicator label="Saving firm" />} {saving ? "Saving..." : "Save"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
