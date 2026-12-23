import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function getTooltipText(element) {
  if (!element) return "";
  return element.dataset.tooltip
    || element.getAttribute("aria-label")
    || element.getAttribute("title")
    || "";
}

export default function GlobalTooltip() {
  const [tooltip, setTooltip] = useState(null);
  const timerRef = useRef(null);
  const nativeTitlesRef = useRef(new Map());

  useEffect(() => {
    const hide = () => {
      window.clearTimeout(timerRef.current);
      setTooltip(null);
      nativeTitlesRef.current.forEach((title, element) => {
        if (!element.getAttribute("title")) element.setAttribute("title", title);
      });
      nativeTitlesRef.current.clear();
    };

    const showForElement = (element, x, y) => {
      const target = element.closest("[data-tooltip], [title], [aria-label]");
      if (!target || target.dataset.tooltipDisabled === "true") {
        hide();
        return;
      }

      const text = getTooltipText(target).trim();
      if (!text) {
        hide();
        return;
      }

      if (target.hasAttribute("title")) {
        const title = target.getAttribute("title");
        nativeTitlesRef.current.set(target, title);
        target.removeAttribute("title");
      }

      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setTooltip({ text, x, y });
      }, 320);
    };

    const onMouseOver = (event) => {
      showForElement(event.target, event.clientX, event.clientY);
    };

    const onMouseMove = (event) => {
      if (!tooltip) return;
      setTooltip((current) => current ? { ...current, x: event.clientX, y: event.clientY } : null);
    };

    const onMouseOut = (event) => {
      if (event.relatedTarget && event.target.contains?.(event.relatedTarget)) return;
      hide();
    };

    const onFocusIn = (event) => {
      const rect = event.target.getBoundingClientRect?.();
      showForElement(event.target, rect?.left + rect?.width / 2 || 0, rect?.bottom || 0);
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") hide();
    };

    document.addEventListener("mouseover", onMouseOver);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseout", onMouseOut);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timerRef.current);
      document.removeEventListener("mouseover", onMouseOver);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!tooltip) return null;

  const left = Math.max(8, Math.min(window.innerWidth - 220, tooltip.x + 10));
  const top = tooltip.y > 70 ? tooltip.y - 48 : tooltip.y + 16;

  return createPortal(
    <div
      className="global-app-tooltip"
      role="tooltip"
      style={{ left: `${left}px`, top: `${top}px` }}
    >
      {tooltip.text}
    </div>,
    document.body,
  );
}
