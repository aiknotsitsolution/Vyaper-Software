import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { businessAddedOrUpdated } from "@/features/businesses/businessSlice";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";
import { updateBusiness } from "@/features/businesses/businessApi";

export default function useBusinessSettings(section, defaults) {
  const dispatch = useDispatch();
  const businesses = useSelector((state) => state.businesses);
  const activeBusinessId = getActiveBusinessId();
  const business = businesses.find((entry) => entry.id === activeBusinessId) || businesses[0];
  const initialSettings = { ...defaults, ...(business?.settings?.[section] || {}) };
  const [draft, setDraft] = useState(() => ({ businessId: business?.id, settings: initialSettings }));
  const [saveState, setSaveState] = useState({ businessId: business?.id, message: "" });
  const saveQueueRef = useRef(Promise.resolve());
  const saveRevisionRef = useRef(0);
  const settings = draft.businessId === business?.id ? draft.settings : initialSettings;

  const updateSettings = (changes) => {
    const nextSettings = { ...settings, ...changes };
    const revision = saveRevisionRef.current + 1;
    saveRevisionRef.current = revision;
    setDraft({ businessId: business?.id, settings: nextSettings });
    setSaveState({ businessId: business?.id, message: "Saving..." });

    if (!business) {
      setSaveState({ businessId: undefined, message: "No active business is available to save these settings." });
      return;
    }

    const businessSnapshot = business;
    const save = saveQueueRef.current.catch(() => undefined).then(async () => {
      const updatedBusiness = await updateBusiness(businessSnapshot.id, {
        settings: {
          ...(businessSnapshot.settings || {}),
          [section]: nextSettings,
        },
      });
      dispatch(businessAddedOrUpdated({ ...businessSnapshot, ...updatedBusiness }));
      if (saveRevisionRef.current === revision) {
        setSaveState({ businessId: businessSnapshot.id, message: "Saved" });
      }
    });

    saveQueueRef.current = save;
    save.catch((error) => {
      if (saveRevisionRef.current === revision) {
        setSaveState({
          businessId: businessSnapshot.id,
          message: error.message || "Settings could not be saved.",
        });
      }
    });
  };

  const updateSetting = (key, value) => updateSettings({ [key]: value });
  const saveMessage = saveState.businessId === business?.id ? saveState.message : "";
  return { business, saveMessage, settings, updateSetting, updateSettings };
}
