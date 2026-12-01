import { useState } from "react";
import "./InfoTooltip.css";

function InfoTooltip({ text }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <span className="info-tooltip">
      <button
        type="button"
        className="info-button"
        aria-label="More information"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        i
      </button>

      {isOpen && (
        <>
          <span
            className="tooltip-backdrop"
            onClick={() => setIsOpen(false)}
          />
          <span className="tooltip-content" role="tooltip">
            {text}
          </span>
        </>
      )}
    </span>
  );
}

export default InfoTooltip;