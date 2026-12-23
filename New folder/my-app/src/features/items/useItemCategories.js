import { useEffect, useMemo, useState } from "react";
import { listItemCategories } from "./itemsApi";

const ignoreError = () => {};

export function useItemCategories(items = [], onError = ignoreError) {
  const [savedCategories, setSavedCategories] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    listItemCategories(controller.signal)
      .then((result) => {
        setSavedCategories(result.data.map((category) => category.name));
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          onError(`Item categories could not be loaded: ${error.message}`);
        }
      });
    return () => controller.abort();
  }, [onError]);

  return useMemo(() => [...new Set([
    ...savedCategories,
    ...items.map((item) => String(item.category || "").trim())
      .filter((category) => category && category.toUpperCase() !== "ALL"),
  ])].sort((a, b) => a.localeCompare(b)), [items, savedCategories]);
}
