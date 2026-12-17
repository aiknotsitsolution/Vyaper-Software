import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { ImagePlus, PenTool, Upload, X } from "lucide-react";
import { updateBusiness } from "@/features/businesses/businessApi";
import { businessAddedOrUpdated } from "@/features/businesses/businessSlice";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

const businessTypes = ["Retailer", "Wholesaler", "Distributor", "Manufacturer", "Service Provider", "Other"];
const businessCategories = [
  "Accounting & CA", "Agriculture", "Automobile", "Construction", "Education",
  "Food & Beverage", "Healthcare", "Manufacturing", "Retail", "Other",
];
const states = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh",
  "Lakshadweep", "Puducherry",
];

function initialFields(business) {
  return {
    name: business.name || "",
    phone: business.phone || "",
    gstin: business.gstin || "",
    email: business.email || "",
    businessType: business.businessType || "",
    category: business.category || "",
    state: business.address?.state || "",
    pincode: business.address?.pincode || "",
    address: [business.address?.line1, business.address?.line2, business.address?.city]
      .filter(Boolean)
      .join(", "),
    logoUrl: business.logoUrl || "",
    signatureUrl: business.signatureUrl || "",
  };
}

async function readResizedImage(file, maxWidth, maxHeight) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a PNG, JPEG, or WebP image.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 8 MB.");
  }
  if (typeof createImageBitmap !== "function") {
    throw new Error("Image resizing is not supported by this browser.");
  }

  const image = await createImageBitmap(file);
  try {
    let scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
    let quality = 0.82;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The selected image could not be processed.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/webp", quality);
      if (dataUrl.length <= 580_000) return dataUrl;
      scale *= 0.75;
      quality *= 0.85;
    }
  } finally {
    image.close();
  }
  throw new Error("This image could not be compressed enough. Choose a smaller image.");
}

export default function BusinessProfilePage({ token }) {
  const businesses = useSelector((state) => state.businesses);
  const activeBusinessId = getActiveBusinessId();
  const business = businesses.find((entry) => entry.id === activeBusinessId) || businesses[0];

  if (!business) {
    return <section className="business-profile-page"><p role="alert">No business profile is available to edit.</p></section>;
  }

  return <BusinessProfileEditor key={business.id} business={business} token={token} />;
}

function BusinessProfileEditor({ business, token }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [fields, setFields] = useState(() => initialFields(business));
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("error");
  const [saving, setSaving] = useState(false);
  const logoInput = useRef(null);
  const signatureInput = useRef(null);

  const updateField = (field, value) => {
    setFields((current) => ({ ...current, [field]: value }));
  };

  const chooseImage = async (event, field, maxWidth, maxHeight) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice("");
    try {
      updateField(field, await readResizedImage(file, maxWidth, maxHeight));
    } catch (error) {
      setNoticeType("error");
      setNotice(error.message || "The selected image could not be processed.");
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!business) {
      setNoticeType("error");
      setNotice("No business profile is available to edit.");
      return;
    }
    setNotice("");
    setSaving(true);
    try {
      const updatedBusiness = await updateBusiness(business.id, {
        name: fields.name.trim(),
        phone: fields.phone.trim(),
        gstin: fields.gstin.trim(),
        email: fields.email.trim(),
        businessType: fields.businessType,
        category: fields.category,
        address: {
          ...business.address,
          line1: fields.address.trim(),
          state: fields.state,
          pincode: fields.pincode.trim(),
          country: business.address?.country || "India",
        },
        logoUrl: fields.logoUrl,
        signatureUrl: fields.signatureUrl,
      }, token);
      dispatch(businessAddedOrUpdated(updatedBusiness));
      setNoticeType("success");
      setNotice("Business profile saved.");
    } catch (error) {
      setNoticeType("error");
      setNotice(error.message || "The business profile could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="business-profile-page">
      <header className="business-profile-header">
        <div>
          <h1>Edit Profile</h1>
          <p>Update your business details and invoice branding.</p>
        </div>
        <button type="button" className="business-profile-close" aria-label="Close profile editor" onClick={() => navigate(-1)}>
          <X size={20} />
        </button>
      </header>

      <form className="business-profile-form" onSubmit={saveProfile}>
        <div className="business-profile-content">
          <section className="business-profile-branding" aria-label="Business branding">
            <div className="business-profile-logo">
              {fields.logoUrl
                ? <img src={fields.logoUrl} alt="Business logo preview" />
                : <ImagePlus size={27} aria-hidden="true" />}
            </div>
            <div className="business-profile-upload-actions">
              <strong>Business Logo</strong>
              <p>PNG, JPEG or WebP. Images are resized before saving.</p>
              <input
                ref={logoInput}
                className="business-profile-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload business logo"
                onChange={(event) => chooseImage(event, "logoUrl", 900, 900)}
              />
              <div>
                <button type="button" onClick={() => logoInput.current?.click()}><Upload size={15} /> Upload Logo</button>
                {fields.logoUrl && <button type="button" className="business-profile-remove" onClick={() => updateField("logoUrl", "")}>Remove</button>}
              </div>
            </div>
          </section>

          <div className="business-profile-grid">
            <section className="business-profile-fields">
              <h2>Business Details</h2>
              <label>
                <span>Business Name <b>*</b></span>
                <input required maxLength={120} value={fields.name} onChange={(event) => updateField("name", event.target.value)} />
              </label>
              <label>
                <span>Phone Number</span>
                <input type="tel" maxLength={20} value={fields.phone} onChange={(event) => updateField("phone", event.target.value)} />
              </label>
              <label>
                <span>GSTIN</span>
                <input maxLength={20} value={fields.gstin} onChange={(event) => updateField("gstin", event.target.value)} />
              </label>
              <label>
                <span>Email ID</span>
                <input type="email" maxLength={120} value={fields.email} onChange={(event) => updateField("email", event.target.value)} />
              </label>
            </section>

            <section className="business-profile-fields">
              <h2>More Details</h2>
              <label>
                <span>Business Type</span>
                <select value={fields.businessType} onChange={(event) => updateField("businessType", event.target.value)}>
                  <option value="">Select business type</option>
                  {fields.businessType && !businessTypes.includes(fields.businessType) && <option>{fields.businessType}</option>}
                  {businessTypes.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                <span>Business Category</span>
                <select value={fields.category} onChange={(event) => updateField("category", event.target.value)}>
                  <option value="">Select business category</option>
                  {fields.category && !businessCategories.includes(fields.category) && <option>{fields.category}</option>}
                  {businessCategories.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>
                <span>State</span>
                <select value={fields.state} onChange={(event) => updateField("state", event.target.value)}>
                  <option value="">Select state</option>
                  {states.map((option) => <option key={option}>{option}</option>)}
                  {fields.state && !states.includes(fields.state) && <option>{fields.state}</option>}
                </select>
              </label>
              <label>
                <span>Pincode</span>
                <input inputMode="numeric" maxLength={12} value={fields.pincode} onChange={(event) => updateField("pincode", event.target.value)} />
              </label>
            </section>

            <section className="business-profile-fields business-profile-address">
              <h2>Business Address</h2>
              <label>
                <span>Address</span>
                <textarea rows={5} maxLength={500} value={fields.address} onChange={(event) => updateField("address", event.target.value)} />
              </label>
              <div className="business-profile-signature">
                <span>Signature</span>
                <div className="business-profile-signature-preview">
                  {fields.signatureUrl ? <img src={fields.signatureUrl} alt="Signature preview" /> : <PenTool size={22} aria-hidden="true" />}
                </div>
                <input
                  ref={signatureInput}
                  className="business-profile-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload authorized signature"
                  onChange={(event) => chooseImage(event, "signatureUrl", 1000, 400)}
                />
                <div className="business-profile-signature-actions">
                  <button type="button" onClick={() => signatureInput.current?.click()}><Upload size={15} /> {fields.signatureUrl ? "Change Signature" : "Upload Signature"}</button>
                  {fields.signatureUrl && <button type="button" className="business-profile-remove" onClick={() => updateField("signatureUrl", "")}>Remove</button>}
                </div>
              </div>
            </section>
          </div>
          {notice && <p className={`business-profile-notice ${noticeType}`} role={noticeType === "error" ? "alert" : "status"}>{notice}</p>}
        </div>

        <footer className="business-profile-footer">
          <button type="button" className="business-profile-cancel" onClick={() => navigate(-1)}>Cancel</button>
          <button type="submit" className="business-profile-save" disabled={saving}>{saving ? "Saving..." : "Save Changes"}</button>
        </footer>
      </form>
    </section>
  );
}
