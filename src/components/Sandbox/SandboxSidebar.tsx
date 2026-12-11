/**
 * FICSIT Sandbox — Armored Build Gun Catalog Sidebar
 *
 * Collapsible catalog with separated Machines & Blueprints tabs,
 * category filter pills, backlit thumbnails, and List/Card views.
 */

import React, { useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  List,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import {
  getMachinesByCategory,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  type MachineCategory,
  type MachineRegistryEntry,
  getMachineName,
  getMachinePowerUsage,
  getMachinePowerProduction,
  getMachineImageUrl,
} from '../../engine/sandbox/machineRegistry';
import { AppImage } from '../Common/AppImage';
import { BlueprintShelf } from './BlueprintShelf';

interface SandboxSidebarProps {
  selectedMachineIds: string[];
}

type SidebarTab = 'machines' | 'blueprints';
type CategoryFilter = 'all' | MachineCategory;
type ViewMode = 'list' | 'card';
const VIEW_STORAGE_KEY = 'sandbox-sidebar-view';

const CATEGORY_SHORT_LABELS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'production', label: 'Prod' },
  { id: 'extraction', label: 'Extract' },
  { id: 'logistics', label: 'Logi' },
  { id: 'power', label: 'Power' },
  { id: 'storage', label: 'Store' },
];

function loadViewMode(): ViewMode {
  if (typeof window === 'undefined') return 'list';
  return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'card' ? 'card' : 'list';
}

export function SandboxSidebar({ selectedMachineIds }: SandboxSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('machines');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [collapsedCats, setCollapsedCats] = useState<Set<MachineCategory>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>(loadViewMode);

  const changeView = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') window.localStorage.setItem(VIEW_STORAGE_KEY, mode);
  }, []);

  const toggleCategory = useCallback((cat: MachineCategory) => {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }, []);

  const handleMachineClick = useCallback((machineId: string) => {
    window.dispatchEvent(
      new CustomEvent('sandbox:tool', { detail: { mode: 'place', machineId } })
    );
  }, []);

  const query = search.toLowerCase().trim();

  if (isCollapsed) {
    return (
      <aside className="sandbox-sidebar is-collapsed">
        <div className="sandbox-sidebar-header justify-center px-2">
          <button
            type="button"
            className="sandbox-sidebar-rail-btn"
            onClick={() => setIsCollapsed(false)}
            title="Expand Build Catalog"
            aria-label="Expand Build Catalog"
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <div className="flex flex-col items-center gap-2 py-3">
          <button
            type="button"
            className="sandbox-sidebar-rail-btn"
            onClick={() => {
              setSidebarTab('machines');
              setIsCollapsed(false);
            }}
            title="Open Machine Catalog"
          >
            <Wrench size={14} />
          </button>
          <button
            type="button"
            className="sandbox-sidebar-rail-btn"
            onClick={() => {
              setSidebarTab('blueprints');
              setIsCollapsed(false);
            }}
            title="Open Blueprints"
          >
            <Layers size={14} />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="sandbox-sidebar">
      {/* Armored Header */}
      <div className="sandbox-sidebar-header">
        <div className="flex items-center gap-2 min-w-0">
          <div className="sf-power-hazard-chevrons" aria-hidden="true">
            <span style={{ height: 12, width: 5 }} />
            <span style={{ height: 12, width: 5 }} />
          </div>
          <span className="text-[10.5px] font-mono font-black tracking-[0.15em] uppercase text-[#e2e8f0] truncate">
            Build Catalog
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {sidebarTab === 'machines' && (
            <div className="sandbox-view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={`sandbox-view-btn${viewMode === 'card' ? ' is-active' : ''}`}
                onClick={() => changeView('card')}
                aria-pressed={viewMode === 'card'}
                title="Card grid view"
              >
                <LayoutGrid size={12} />
              </button>
              <button
                type="button"
                className={`sandbox-view-btn${viewMode === 'list' ? ' is-active' : ''}`}
                onClick={() => changeView('list')}
                aria-pressed={viewMode === 'list'}
                title="Compact list view"
              >
                <List size={12} />
              </button>
            </div>
          )}

          <button
            type="button"
            className="sandbox-sidebar-rail-btn"
            onClick={() => setIsCollapsed(true)}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft size={14} />
          </button>
        </div>
      </div>

      {/* Top Mode Switcher: Machines vs Blueprints */}
      <div className="sandbox-sidebar-tabs">
        <button
          type="button"
          className={`sandbox-sidebar-tab-btn ${sidebarTab === 'machines' ? 'is-active' : ''}`}
          onClick={() => setSidebarTab('machines')}
        >
          <Wrench size={11} />
          <span>Machines</span>
        </button>
        <button
          type="button"
          className={`sandbox-sidebar-tab-btn ${sidebarTab === 'blueprints' ? 'is-active' : ''}`}
          onClick={() => setSidebarTab('blueprints')}
        >
          <Layers size={11} />
          <span>Blueprints</span>
        </button>
      </div>

      {sidebarTab === 'blueprints' ? (
        <div className="flex-1 overflow-y-auto sf-tscroll">
          <BlueprintShelf selectedMachineIds={selectedMachineIds} />
        </div>
      ) : (
        <>
          {/* Search Bar */}
          <div className="sandbox-search bg-[#0a0d14] border-b border-[#1c2333]">
            <Search size={13} className="text-[#64748b] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search machines…"
              className="sandbox-search-input text-[#e2e8f0]"
              id="sandbox-machine-search"
              aria-label="Search machines"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="sandbox-search-clear"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Quick Category Pills */}
          <div className="sandbox-cat-pills">
            {CATEGORY_SHORT_LABELS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`sandbox-cat-pill ${categoryFilter === cat.id ? 'is-active' : ''}`}
                onClick={() => setCategoryFilter(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Machine List / Grid */}
          <div className="sandbox-machine-list sf-tscroll">
            {CATEGORY_ORDER.filter((cat) => categoryFilter === 'all' || categoryFilter === cat).map((cat) => {
              const entries = getMachinesByCategory(cat).filter((entry) => {
                if (!query) return true;
                const name = getMachineName(entry.machineId);
                return name.toLowerCase().includes(query) || cat.includes(query);
              });

              if (entries.length === 0) return null;

              const isCollapsedCat = collapsedCats.has(cat);

              return (
                <div key={cat} className="sandbox-category">
                  <button
                    type="button"
                    className="sandbox-category-header"
                    onClick={() => toggleCategory(cat)}
                    aria-expanded={!isCollapsedCat}
                  >
                    <span
                      className="sandbox-category-dot"
                      style={{ background: entries[0]?.accentColor ?? '#f48721' }}
                    />
                    <span>{CATEGORY_LABELS[cat]}</span>
                    <span className="sandbox-category-count">{entries.length}</span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      style={{
                        transform: isCollapsedCat ? 'rotate(-90deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s',
                        marginLeft: 'auto',
                        flexShrink: 0,
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {!isCollapsedCat && (
                    viewMode === 'card' ? (
                      <div className="sandbox-machine-grid">
                        {entries.map((entry) => (
                          <MachineCard key={entry.machineId} entry={entry} onPlace={handleMachineClick} />
                        ))}
                      </div>
                    ) : (
                      <div className="sandbox-category-items">
                        {entries.map((entry) => (
                          <MachineListItem key={entry.machineId} entry={entry} onPlace={handleMachineClick} />
                        ))}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}

// ─── Shared Machine Presentation ──────────────────────────────────────────────

function machineMeta(entry: MachineRegistryEntry) {
  const name = getMachineName(entry.machineId);
  const isGenerator = getMachinePowerProduction(entry.machineId) > 0;
  const powerVal = isGenerator
    ? getMachinePowerProduction(entry.machineId)
    : getMachinePowerUsage(entry.machineId);
  const powerText = isGenerator ? `+${powerVal}MW` : `${powerVal}MW`;
  return { name, powerText, imageUrl: getMachineImageUrl(entry.machineId), footprint: entry.footprint };
}

function MachineThumb({
  entry,
  name,
  imageUrl,
  className,
}: {
  entry: MachineRegistryEntry;
  name: string;
  imageUrl?: string;
  className?: string;
}) {
  return imageUrl ? (
    <AppImage
      idKey={entry.machineId}
      fallbackUrl={imageUrl}
      alt={name}
      className={className ?? 'w-full h-full object-contain select-none pointer-events-none'}
    />
  ) : (
    <span className="text-[10px] font-mono font-black" style={{ color: entry.accentColor }}>
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

interface MachineItemProps {
  entry: MachineRegistryEntry;
  onPlace: (machineId: string) => void;
}

function MachineListItem({ entry, onPlace }: MachineItemProps) {
  const { name, powerText, imageUrl, footprint } = machineMeta(entry);
  return (
    <button
      type="button"
      className="sandbox-machine-btn"
      onClick={() => onPlace(entry.machineId)}
      title={`${name} · ${footprint.width}×${footprint.height} foundations · ${powerText}`}
      id={`sandbox-machine-${entry.machineId}`}
    >
      <span
        className="sf-power-icon-lit w-9 h-9 p-1 shrink-0"
        style={{ borderColor: `${entry.accentColor}55` }}
      >
        <MachineThumb entry={entry} name={name} imageUrl={imageUrl} />
      </span>
      <span className="sandbox-machine-info">
        <span className="sandbox-machine-name">{name}</span>
        <span className="sandbox-machine-meta">
          {footprint.width}×{footprint.height} ·{' '}
          <span style={{ color: entry.accentColor }}>{powerText}</span>
        </span>
      </span>
    </button>
  );
}

function MachineCard({ entry, onPlace }: MachineItemProps) {
  const { name, powerText, imageUrl, footprint } = machineMeta(entry);
  return (
    <button
      type="button"
      className="sandbox-machine-card"
      onClick={() => onPlace(entry.machineId)}
      title={`${name} · ${footprint.width}×${footprint.height} foundations · ${powerText}`}
      id={`sandbox-machine-${entry.machineId}`}
    >
      <span
        className="sf-power-icon-lit w-12 h-12 p-1.5"
        style={{ borderColor: `${entry.accentColor}55` }}
      >
        <MachineThumb entry={entry} name={name} imageUrl={imageUrl} />
      </span>
      <span className="sandbox-machine-card-name">{name}</span>
      <span className="sandbox-machine-card-meta">
        {footprint.width}×{footprint.height} ·{' '}
        <span style={{ color: entry.accentColor }}>{powerText}</span>
      </span>
    </button>
  );
}
