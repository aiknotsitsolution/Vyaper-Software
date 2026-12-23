import { useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { SectionHeading, SettingCheckbox } from "./SettingsControls";
import useBusinessSettings from "./useBusinessSettings";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const defaultTaxRates = [
  ["igst-0", "IGST@0%", 0, "IGST"],
  ["sgst-0", "SGST@0%", 0, "SGST"],
  ["cgst-0", "CGST@0%", 0, "CGST"],
  ["igst-025", "IGST@0.25%", 0.25, "IGST"],
  ["sgst-0125", "SGST@0.125%", 0.125, "SGST"],
  ["cgst-0125", "CGST@0.125%", 0.125, "CGST"],
  ["igst-3", "IGST@3%", 3, "IGST"],
  ["sgst-15", "SGST@1.5%", 1.5, "SGST"],
  ["cgst-15", "CGST@1.5%", 1.5, "CGST"],
  ["igst-5", "IGST@5%", 5, "IGST"],
  ["sgst-25", "SGST@2.5%", 2.5, "SGST"],
  ["cgst-25", "CGST@2.5%", 2.5, "CGST"],
  ["igst-12", "IGST@12%", 12, "IGST"],
  ["sgst-6", "SGST@6%", 6, "SGST"],
  ["cgst-6", "CGST@6%", 6, "CGST"],
  ["igst-18", "IGST@18%", 18, "IGST"],
  ["sgst-9", "SGST@9%", 9, "SGST"],
  ["cgst-9", "CGST@9%", 9, "CGST"],
  ["igst-28", "IGST@28%", 28, "IGST"],
  ["sgst-14", "SGST@14%", 14, "SGST"],
  ["cgst-14", "CGST@14%", 14, "CGST"],
  ["exempt", "Exempt", 0, "Other"],
  ["igst-40", "IGST@40%", 40, "IGST"],
  ["sgst-20", "SGST@20%", 20, "SGST"],
  ["cgst-20", "CGST@20%", 20, "CGST"],
].map(([id, name, rate, type]) => ({ id, name, rate, type }));

const defaultTaxGroups = [
  ["gst-0", "GST@0%", ["sgst-0", "cgst-0"]],
  ["gst-025", "GST@0.25%", ["sgst-0125", "cgst-0125"]],
  ["gst-3", "GST@3%", ["sgst-15", "cgst-15"]],
  ["gst-5", "GST@5%", ["sgst-25", "cgst-25"]],
  ["gst-12", "GST@12%", ["sgst-6", "cgst-6"]],
  ["gst-18", "GST@18%", ["sgst-9", "cgst-9"]],
  ["gst-28", "GST@28%", ["sgst-14", "cgst-14"]],
  ["gst-40", "GST@40%", ["sgst-20", "cgst-20"]],
].map(([id, name, rateIds]) => ({ id, name, rateIds }));

const gstDefaults = {
  enabled: true,
  hsnEnabled: true,
  reverseCharge: false,
  placeOfSupply: true,
  compositeScheme: false,
  tcsEnabled: false,
  tdsEnabled: false,
  taxRates: defaultTaxRates,
  taxGroups: defaultTaxGroups,
};

function TaxModal({ mode, initial, rates, existingNames, onClose, onSave }) {
  const isGroup = mode.includes("group");
  const [name, setName] = useState(initial?.name || "");
  const [rate, setRate] = useState(initial?.rate ?? "");
  const [type, setType] = useState(initial?.type || "Other");
  const [selectedRateIds, setSelectedRateIds] = useState(
    Array.isArray(initial?.rateIds) ? initial.rateIds : [],
  );
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(isGroup ? "Enter a tax group name." : "Enter a tax name.");
      return;
    }
    if (existingNames.some((existingName) => existingName.toLowerCase() === trimmedName.toLowerCase())) {
      setError(`A ${isGroup ? "tax group" : "tax rate"} with this name already exists.`);
      return;
    }
    if (!isGroup && (!Number.isFinite(Number(rate)) || Number(rate) < 0 || Number(rate) > 100)) {
      setError("Enter a tax rate between 0 and 100.");
      return;
    }
    if (isGroup && selectedRateIds.length === 0) {
      setError("Select at least one tax rate for this group.");
      return;
    }
    onSave(isGroup
      ? { ...initial, id: initial?.id || createTaxId(), name: trimmedName, rateIds: selectedRateIds }
      : { ...initial, id: initial?.id || createTaxId(), name: trimmedName, rate: Number(rate), type });
  };

  const toggleRate = (id) => {
    setSelectedRateIds((current) => current.includes(id)
      ? current.filter((rateId) => rateId !== id)
      : [...current, id]);
  };

  return (
    <div className="gst-modal-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <form className={`gst-modal${isGroup ? " gst-group-modal" : ""}`} onSubmit={submit} role="dialog" aria-modal="true">
        <header>
          <h2>{initial ? "Edit" : "Add"} Tax {isGroup ? "Group" : "Rate"}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button>
        </header>
        <input
          autoFocus
          aria-label={isGroup ? "Tax group name" : "Tax name"}
          placeholder={isGroup ? "Enter Group Name" : "Tax Name"}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {isGroup ? (
          <>
            <strong className="gst-modal-section-label">Select Taxes</strong>
            <div className="gst-tax-selection-list">
              {rates.map((tax) => (
                <label key={tax.id}>
                  <span>{tax.name}</span>
                  <span>{tax.rate}%</span>
                  <input type="checkbox" checked={selectedRateIds.includes(tax.id)} onChange={() => toggleRate(tax.id)} />
                </label>
              ))}
              {rates.length === 0 && <p>Add tax rates before creating a group.</p>}
            </div>
          </>
        ) : (
          <div className="gst-rate-entry">
            <input
              aria-label="Tax rate percentage"
              type="number"
              min="0"
              max="100"
              step="0.001"
              placeholder="Rate"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            <select aria-label="Tax type" value={type} onChange={(event) => setType(event.target.value)}>
              <option>Other</option>
              <option>SGST</option>
              <option>CGST</option>
              <option>IGST</option>
            </select>
          </div>
        )}
        {error && <p className="gst-modal-error" role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={isGroup && rates.length === 0}>Save</button>
        </footer>
      </form>
    </div>
  );
}

function createTaxId() {
  return `tax-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function GstSettings() {
  const { confirm, dialog } = useConfirmDialog();
  const { saveMessage, settings, updateSetting, updateSettings } = useBusinessSettings("gst", gstDefaults);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const rates = Array.isArray(settings.taxRates) ? settings.taxRates : [];
  const groups = Array.isArray(settings.taxGroups) ? settings.taxGroups : [];

  const openRate = (tax = null) => setModal({ mode: "rate", initial: tax });
  const openGroup = (group = null) => setModal({ mode: "group", initial: group });

  const saveTax = (tax) => {
    if (modal.mode === "rate") {
      updateSetting("taxRates", modal.initial
        ? rates.map((entry) => entry.id === tax.id ? tax : entry)
        : [...rates, tax]);
    } else {
      updateSetting("taxGroups", modal.initial
        ? groups.map((entry) => entry.id === tax.id ? tax : entry)
        : [...groups, tax]);
    }
    setNotice("");
    setModal(null);
  };

  const removeRate = async (tax) => {
    if (!await confirm({
      title: "Delete Tax Rate?",
      message: `Delete ${tax.name}? Tax groups using it will also be updated.`,
      confirmLabel: "Delete tax rate",
      destructive: true,
    })) return;
    updateSettings({
      taxRates: rates.filter((entry) => entry.id !== tax.id),
      taxGroups: groups.map((group) => ({
        ...group,
        rateIds: (Array.isArray(group.rateIds) ? group.rateIds : []).filter((rateId) => rateId !== tax.id),
      })),
    });
  };

  const removeGroup = async (group) => {
    if (!await confirm({
      title: "Delete Tax Group?",
      message: `Delete ${group.name}?`,
      confirmLabel: "Delete tax group",
      destructive: true,
    })) return;
    updateSetting("taxGroups", groups.filter((entry) => entry.id !== group.id));
  };
  const closeModal = async () => {
    if (await confirm({
      title: "Close Tax Form?",
      message: "Your unsaved tax details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setModal(null);
  };

  return (
    <div className="gst-settings">
      {dialog}
      <section className="gst-settings-column gst-feature-column">
        <SectionHeading>GST Settings</SectionHeading>
        <SettingCheckbox label="Enable GST" checked={settings.enabled} onChange={(event) => updateSetting("enabled", event.target.checked)} />
        <SettingCheckbox label="Enable HSN/SAC Code" checked={settings.hsnEnabled} onChange={(event) => updateSetting("hsnEnabled", event.target.checked)} />
        <SettingCheckbox label="Reverse Charge" checked={settings.reverseCharge} onChange={(event) => updateSetting("reverseCharge", event.target.checked)} />
        <SettingCheckbox label="Enable Place of Supply" checked={settings.placeOfSupply} onChange={(event) => updateSetting("placeOfSupply", event.target.checked)} />
        <SettingCheckbox label="Composite Scheme" checked={settings.compositeScheme} onChange={(event) => updateSetting("compositeScheme", event.target.checked)} />
        <SettingCheckbox label="Enable TCS" checked={settings.tcsEnabled} onChange={(event) => updateSetting("tcsEnabled", event.target.checked)} />
        <SettingCheckbox label="Enable TDS" checked={settings.tdsEnabled} onChange={(event) => updateSetting("tdsEnabled", event.target.checked)} />
        <button type="button" className="gst-tax-list-button" onClick={() => document.querySelector(".gst-rates-list")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Tax List &gt;</button>
      </section>

      <section className="gst-settings-column">
        <div className="gst-section-title">
          <SectionHeading>Tax Rates</SectionHeading>
          <button type="button" aria-label="Add tax rate" onClick={() => openRate()}><Plus size={22} /></button>
        </div>
        <div className="gst-rates-list">
          {rates.map((tax) => (
            <article className="gst-tax-rate-row" key={tax.id}>
              <span>{tax.name}</span>
              <span>{tax.rate}</span>
              <button type="button" aria-label={`Edit ${tax.name}`} onClick={() => openRate(tax)}><Pencil size={14} /></button>
              <button type="button" aria-label={`Delete ${tax.name}`} onClick={() => removeRate(tax)}><Trash2 size={16} /></button>
            </article>
          ))}
          {rates.length === 0 && <p className="gst-empty-state">No tax rates yet. Add one to get started.</p>}
        </div>
      </section>

      <section className="gst-settings-column">
        <div className="gst-section-title">
          <SectionHeading>Tax Group</SectionHeading>
          <button type="button" aria-label="Add tax group" onClick={() => openGroup()}><Plus size={22} /></button>
        </div>
        <div className="gst-groups-list">
          {groups.map((group) => {
            const groupRates = (Array.isArray(group.rateIds) ? group.rateIds : [])
              .map((id) => rates.find((tax) => tax.id === id))
              .filter(Boolean);
            return (
              <article className="gst-tax-group-row" key={group.id}>
                <div className="gst-tax-group-actions">
                  <strong>{group.name}</strong>
                  <button type="button" aria-label={`Edit ${group.name}`} onClick={() => openGroup(group)}><Pencil size={14} /></button>
                  <button type="button" aria-label={`Delete ${group.name}`} onClick={() => removeGroup(group)}><Trash2 size={16} /></button>
                </div>
                <div className="gst-tax-group-rates">
                  {groupRates.length
                    ? groupRates.map((tax) => <span key={tax.id}>{tax.name}</span>)
                    : <span className="gst-unconfigured-rate">No tax rates selected</span>}
                </div>
              </article>
            );
          })}
          {groups.length === 0 && <p className="gst-empty-state">No tax groups yet. Add one to get started.</p>}
        </div>
      </section>

      <div className="gst-save-status" role="status">{notice || saveMessage}</div>
      {modal && (
        <TaxModal
          mode={modal.mode}
          initial={modal.initial}
          rates={rates}
          existingNames={(modal.mode === "rate" ? rates : groups)
            .filter((entry) => entry.id !== modal.initial?.id)
            .map((entry) => entry.name)}
          onClose={closeModal}
          onSave={saveTax}
        />
      )}
    </div>
  );
}
