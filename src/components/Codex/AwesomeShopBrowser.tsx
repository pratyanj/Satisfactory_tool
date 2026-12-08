import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Search,
  Square,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { awesomeShop, buildings, items } from '../../engine/data';
import { AppImage } from '../Common/AppImage';

interface Props {
  onBack: () => void;
  onNavigateItem: (itemId: string) => void;
  onNavigateBuilding: (buildingId: string) => void;
}

type OwnershipFilter = 'all' | 'locked' | 'owned';

const STORAGE_KEY = 'sf_shop_purchased';

function loadPurchasedItems(): Set<string> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return new Set<string>();
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((s): s is string => typeof s === 'string'))
      : new Set<string>();
  } catch {
    return new Set<string>();
  }
}

export function AwesomeShopBrowser({ onBack, onNavigateItem, onNavigateBuilding }: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [purchasedItems, setPurchasedItems] = useState<Set<string>>(() =>
    loadPurchasedItems()
  );

  const togglePurchased = (id: string) => {
    setPurchasedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of awesomeShop) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
    return [{ name: 'All', count: awesomeShop.length }, ...sorted];
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return awesomeShop.filter((item) => {
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      const isOwned = purchasedItems.has(item.id);
      const matchesOwnership =
        ownershipFilter === 'all' ||
        (ownershipFilter === 'owned' && isOwned) ||
        (ownershipFilter === 'locked' && !isOwned);
      return matchesSearch && matchesCategory && matchesOwnership;
    });
  }, [search, selectedCategory, ownershipFilter, purchasedItems]);

  const statistics = useMemo(() => {
    let purchasedCoupons = 0;
    let lockedCoupons = 0;
    for (const item of awesomeShop) {
      if (purchasedItems.has(item.id)) purchasedCoupons += item.cost;
      else lockedCoupons += item.cost;
    }
    return {
      purchasedCount: purchasedItems.size,
      purchasedCoupons,
      lockedCount: awesomeShop.length - purchasedItems.size,
      lockedCoupons,
      totalCoupons: purchasedCoupons + lockedCoupons,
    };
  }, [purchasedItems]);

  return (
    <div className="ib-root shop-root">
      {/* ── Unified Machined Gunmetal Topbar ── */}
      <header className="ib-topbar">
        <div className="ib-topbar-inner">
          <div className="ib-topbar-left">
            <button type="button" className="cdx-back-btn ib-back-btn" onClick={onBack}>
              <ArrowLeft size={13} />
              <span>Hub</span>
            </button>
            <span className="ib-plate-hazard" aria-hidden="true" />
            <span className="ib-topbar-title">FICSIT // AWESOME SHOP</span>
          </div>

          <div className="shop-topbar-right">
            <div className="shop-ticket-deck" aria-label="Ticket summary">
              <div className="shop-ticket-stat">
                <span className="shop-ticket-lbl">OWNED</span>
                <span className="shop-ticket-val is-owned">
                  {statistics.purchasedCount} ({statistics.purchasedCoupons})
                </span>
              </div>
              <span className="shop-ticket-sep" aria-hidden="true" />
              <div className="shop-ticket-stat">
                <span className="shop-ticket-lbl">REMAINING</span>
                <span className="shop-ticket-val is-locked">
                  {statistics.lockedCount} ({statistics.lockedCoupons})
                </span>
              </div>
              <span className="shop-ticket-sep" aria-hidden="true" />
              <div className="shop-ticket-stat">
                <span className="shop-ticket-lbl">TOTAL</span>
                <span className="shop-ticket-val">
                  <AppImage
                    idKey="ficsit_coupon"
                    alt="Coupon"
                    className="shop-coupon-mini"
                  />
                  <span>{statistics.totalCoupons}</span>
                </span>
              </div>
            </div>

            <div className="ib-topbar-status">
              <span className="ib-status-dot" />
              <span>CATALOG // ACTIVE</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Scrollable Body: Control Deck + Machined Shop Cards ── */}
      <div className="ib-grid-wrap">
        {/* Hardware Plate Control Deck */}
        <section className="ib-controls-plate" aria-label="Shop filters and search">
          <div className="ib-controls-head">
            <div className="ib-search-wrap">
              <Search size={14} className="ib-search-icon" />
              <input
                type="text"
                className="ib-search"
                placeholder="Search schematics, statues, materials, or tools..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="ib-search-clear"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="ib-controls-right">
              <div className="ib-pagesize-selector" role="group" aria-label="Ownership filter">
                <span className="ib-pagesize-label">FILTER</span>
                {(['all', 'locked', 'owned'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`ib-pagesize-btn ${
                      ownershipFilter === mode ? 'ib-pagesize-btn--active' : ''
                    }`}
                    onClick={() => setOwnershipFilter(mode)}
                  >
                    {mode.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="ib-count-plate">
                <span className="ib-count-num">{filteredItems.length}</span>
                <span className="ib-count-label">items</span>
              </div>
            </div>
          </div>

          {/* Recessed Category Chip Bay */}
          <div className="ib-cats-bay" role="tablist" aria-label="Shop categories">
            {categories.map((cat) => {
              const isActive = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`ib-cat-pill ${isActive ? 'ib-cat-pill--active' : ''}`}
                  onClick={() => setSelectedCategory(cat.name)}
                >
                  <span className="ib-cat-pill-main">
                    <span className="ib-cat-pill-mark" aria-hidden="true" />
                    <span className="ib-cat-pill-name">{cat.name}</span>
                  </span>
                  <span className="ib-cat-pill-count">{cat.count}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Catalog Grid / Empty State */}
        {filteredItems.length === 0 ? (
          <div className="ib-empty">
            No shop schematics found{search ? ` for "${search}"` : ''}.
          </div>
        ) : (
          <div className="shop-grid">
            {filteredItems.map((item) => {
              const isOwned = purchasedItems.has(item.id);
              const isItem = Boolean(item.unlockType === 'item' && item.unlockId && items[item.unlockId]);
              const isBuilding = Boolean(
                item.unlockType === 'building' && item.unlockId && buildings[item.unlockId]
              );
              const hasLink = isItem || isBuilding;

              const handleNavigate = (e: React.MouseEvent) => {
                e.stopPropagation();
                if (isItem && item.unlockId) onNavigateItem(item.unlockId);
                else if (isBuilding && item.unlockId) onNavigateBuilding(item.unlockId);
              };

              return (
                <article
                  key={item.id}
                  onClick={() => togglePurchased(item.id)}
                  className={`ib-plate-card shop-plate-card ${isOwned ? 'is-owned' : ''}`}
                >
                  {/* Top Gunmetal Strip: Hazard + Category + Ticket Cost Badge */}
                  <div className="ib-plate-head">
                    <div className="ib-plate-head-left">
                      <span className="ib-plate-hazard" aria-hidden="true" />
                      <span className="ib-plate-cat">{item.category}</span>
                    </div>
                    <span
                      className={`ib-plate-corner-badge shop-cost-badge ${
                        isOwned ? 'is-owned' : ''
                      }`}
                      title={`${item.cost} FICSIT ${item.cost === 1 ? 'Coupon' : 'Coupons'}`}
                    >
                      <Ticket size={11} />
                      <span>{item.cost}</span>
                    </span>
                  </div>

                  {/* 3D Mitered Metal Showcase Frame + Image */}
                  <div className="ib-plate-stage">
                    <div className="ib-plate-bay shop-plate-bay">
                      <AppImage
                        idKey={item.unlockId || item.id}
                        fallbackUrl={item.imageUrl}
                        alt={item.name}
                        className="ib-plate-img"
                      />
                      {isOwned && (
                        <span className="shop-owned-chip">
                          <Check size={10} />
                          <span>OWNED</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Recessed Spec + Actions Well */}
                  <div className="shop-plate-foot">
                    <div className="shop-plate-title">{item.name}</div>
                    <p className="shop-plate-desc">{item.description}</p>

                    <div className="shop-plate-actions">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePurchased(item.id);
                        }}
                        className={`shop-own-btn ${isOwned ? 'is-owned' : ''}`}
                      >
                        {isOwned ? <Check size={12} /> : <Square size={12} />}
                        <span>{isOwned ? 'Unlocked' : `${item.cost} ${item.cost === 1 ? 'Ticket' : 'Tickets'}`}</span>
                      </button>

                      {hasLink && (
                        <button
                          type="button"
                          onClick={handleNavigate}
                          className="shop-codex-btn"
                          title="View Codex specifications"
                        >
                          <Tag size={11} />
                          <span>Spec</span>
                          <ArrowUpRight size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
