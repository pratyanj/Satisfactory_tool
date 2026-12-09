import React, { useState } from 'react';
import { BookOpen, FileText, Globe, LayoutGrid, Share2 } from 'lucide-react';
import './header.css';

interface HeaderNavProps {
  topLevelTab: string;
  handleTopLevelTab: (tab: any) => void;
  generateShareLink?: () => void;
  copied?: boolean;
}

const PRIMARY_NAV_ITEMS = [
  { id: 'world_map', label: 'World Map', Icon: Globe },
  { id: 'codex', label: 'Item Codex', Icon: BookOpen },
  { id: 'sandbox', label: 'Sandbox', Icon: LayoutGrid },
] as const;

export function HeaderNav({
  topLevelTab,
  handleTopLevelTab,
  generateShareLink,
  copied,
}: HeaderNavProps) {
  const plannerValue = topLevelTab === 'power_planner' ? 'power_planner' : 'planner';
  const isPlannerActive = topLevelTab === 'planner' || topLevelTab === 'power_planner';
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const selectTab = (tab: string) => {
    handleTopLevelTab(tab);
    setIsMenuOpen(false);
  };

  return (
    <header className="sf-header-wrapper">
      <div className="sf-header-shell">
        <div className="sf-header-frame">
          <div className="sf-header-armor">
            <span className="sf-header-rivet sf-header-rivet--tl" aria-hidden="true" />
            <span className="sf-header-rivet sf-header-rivet--br" aria-hidden="true" />

            {/* Left Brand Dock */}
            <div className="sf-header-brand">
              <div className="sf-hdr-vent-col" aria-hidden="true">
                <div className="sf-hdr-vents">
                  <span />
                  <span />
                  <span />
                </div>
                <span className="sf-hdr-brand-led" />
              </div>
              <div className="sf-title-block">
                <div className="sf-title-row">
                  <span className="sf-title-main">SATISFACTORY</span>
                  <span className="sf-title-sub">TOOL</span>
                </div>
                <div className="sf-title-micro">PLAN. OPTIMIZE. PRODUCE.</div>
              </div>
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              className={`sf-hamburger-btn ${isMenuOpen ? 'is-open' : ''}`}
              onClick={() => setIsMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={isMenuOpen}
            >
              <span className="sf-hamburger-line" />
              <span className="sf-hamburger-line" />
              <span className="sf-hamburger-line" />
            </button>

            {/* Center Sunken Console Well */}
            <nav
              className={`sf-header-console ${isMenuOpen ? 'is-open' : ''}`}
              aria-label="Primary Navigation"
            >
              <div className="sf-nav-links">
                <div className={`sf-nav-select-wrap ${isPlannerActive ? 'active' : ''}`}>
                  <div className="sf-nav-select-label" aria-hidden="true">
                    <FileText size={13} />
                    <span>Plan</span>
                  </div>
                  <div className="sf-planner-segmented" role="tablist" aria-label="Planner Mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={topLevelTab === 'planner'}
                      onClick={() => selectTab('planner')}
                      className={`sf-planner-segment ${
                        isPlannerActive && plannerValue === 'planner' ? 'is-active' : ''
                      }`}
                    >
                      Production
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={topLevelTab === 'power_planner'}
                      onClick={() => selectTab('power_planner')}
                      className={`sf-planner-segment ${
                        isPlannerActive && plannerValue === 'power_planner' ? 'is-active' : ''
                      }`}
                    >
                      Power
                    </button>
                  </div>
                </div>

                <span className="sf-console-divider" aria-hidden="true" />

                {PRIMARY_NAV_ITEMS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectTab(id)}
                    className={`sf-nav-btn ${topLevelTab === id ? 'active' : ''}`}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </button>
                ))}

                {topLevelTab === 'planner' && generateShareLink && (
                  <button
                    type="button"
                    onClick={() => {
                      generateShareLink();
                      setIsMenuOpen(false);
                    }}
                    className={`sf-share-btn ${copied ? 'is-copied' : ''}`}
                  >
                    <Share2 size={13} />
                    <span>{copied ? 'COPIED!' : 'SHARE'}</span>
                  </button>
                )}
              </div>
            </nav>

            {/* Right FICSIT System Telemetry Block */}
            <div className="sf-header-right" aria-hidden="true">
              <div className="sf-ficsit-status">
                <span className="sf-ficsit-logo">FICSIT</span>
                <span className="sf-sys-online">SYS ONLINE</span>
              </div>
              <div className="sf-warning-lights">
                <span className="sf-light sf-light--orange" />
                <span className="sf-light sf-light--green" />
                <span className="sf-light sf-light--dim" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
