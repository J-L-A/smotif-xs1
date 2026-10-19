import React from 'react';
import './MetalToggle.css';

interface MetalToggleProps {
  active: boolean;
  onChange: (active: boolean) => void;
  label?: string;
  title?: string;
}

export const MetalToggle: React.FC<MetalToggleProps> = ({ 
  active, 
  onChange, 
  label = 'ARP', 
  title 
}) => {
  return (
    <button
      type="button"
      className={`arturia-toggle-btn ${active ? 'is-active' : ''}`}
      onClick={() => onChange(!active)}
      title={title || `Toggle ${label} Arpeggiator`}
      aria-pressed={active}
    >
      <span className="arturia-toggle-label">{label}</span>
      
      <div className="arturia-switch-assembly">
        <div className="arturia-switch-nut">
          <div className="arturia-switch-thread" />
          <div className="arturia-switch-lever">
            <div className="arturia-lever-glare" />
          </div>
        </div>
      </div>

      <div className="arturia-toggle-status">
        <span className={`arturia-toggle-led ${active ? 'active' : ''}`} />
        <span className="arturia-toggle-state-text">{active ? 'ON' : 'OFF'}</span>
      </div>
    </button>
  );
};
