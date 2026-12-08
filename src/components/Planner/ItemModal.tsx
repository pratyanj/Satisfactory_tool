import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { items, ItemId, recipes } from '../../engine/data';
import { AppImage } from '../Common/AppImage';

interface ItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (itemId: ItemId) => void;
}

// Helper to dynamically analyze if an item has a valid, non-circular craftable production path
function isItemSolvable(itemId: string): boolean {
  const activeStack = new Set<string>();

  function walk(currentId: string): boolean {
    if (activeStack.has(currentId)) return false; // Cycle detected!
    activeStack.add(currentId);

    try {
      const candidates = recipes.filter(r => r.outputItemId === currentId);
      if (candidates.length === 0) return false;

      return candidates.some(recipe => {
        if (recipe.inputs.length === 0) return true; // base miner/extractor step
        return recipe.inputs.every(input => walk(input.itemId));
      });
    } finally {
      activeStack.delete(currentId);
    }
  }

  return walk(itemId);
}

export function ItemModal({ isOpen, onClose, onSelect }: ItemModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSearchTerm('');
    setSelectedCategory('ALL');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Dynamically calculate which items are fully solvable (excluding circular dependencies)
  const solvableItems = useMemo(() => {
    return Object.values(items).filter(item => isItemSolvable(item.id));
  }, []);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const item of solvableItems) {
      seen.add(item.category || 'Uncategorized');
    }
    return ['ALL', ...Array.from(seen)];
  }, [solvableItems]);

  if (!isOpen || !mounted) return null;

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredItems = solvableItems.filter(item => {
    const cat = item.category || 'Uncategorized';
    const matchesCategory = selectedCategory === 'ALL' || cat === selectedCategory;
    const matchesSearch = !normalizedSearch || item.name.toLowerCase().includes(normalizedSearch);
    return matchesCategory && matchesSearch;
  });

  const groupedItems = filteredItems.reduce((acc, item) => {
    const cat = item.category || 'Uncategorized';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, typeof filteredItems>);

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="sf-plate relative w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden text-white shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Machined Gunmetal Header */}
        <div className="sf-plate-head shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="ib-plate-hazard" aria-hidden="true" />
            <div className="flex flex-col min-w-0">
              <span className="text-[8.5px] font-mono font-bold tracking-[0.18em] text-[#38bdf8] uppercase">
                FICSIT // ITEM CATALOG
              </span>
              <h2 className="text-sm sm:text-base font-extrabold text-[#f1f5f9] tracking-[0.12em] uppercase truncate">
                Select Product
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[#080a0f] border border-[#222838] text-[#38bdf8] tabular-nums">
              {filteredItems.length} Items
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded bg-[#121620] hover:bg-red-500/20 text-[#7c8596] hover:text-red-400 border border-[#222838] hover:border-red-500/40 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Category Filter Toolbar Well */}
        <div className="sf-plate-well px-4 py-3 flex flex-col gap-2.5 shrink-0">
          <div className="relative flex items-center bg-[#080a0f] border border-[#222838] focus-within:border-[#38bdf8] rounded-[6px] transition-colors shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)]">
            <Search className="w-4 h-4 text-[#64748b] ml-3 shrink-0" />
            <input
              type="text"
              placeholder="Search items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-[#f1f5f9] py-2 px-3 focus:outline-none placeholder:text-[#555e70] font-mono text-xs sm:text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mr-2 p-1 rounded text-[#64748b] hover:text-white hover:bg-[#161c29] transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Dynamic Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sf-tscroll">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-[5px] text-[9.5px] font-mono font-extrabold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer border shrink-0 ${
                    active
                      ? 'bg-[#38bdf8]/16 text-[#38bdf8] border-[#38bdf8]/55 shadow-[0_0_12px_rgba(56,189,248,0.16)]'
                      : 'bg-[#121620] text-[#7c8596] border-[#222838] hover:text-[#e2e8f0] hover:border-[#364158]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Items Viewport Well */}
        <div className="sf-plate-well p-4 sm:p-5 overflow-y-auto min-h-0 flex-1 space-y-6 sf-tscroll">
          {Object.entries(groupedItems).map(([category, itemsInCategory]) => (
            <div key={category}>
              <div className="flex items-center justify-between gap-2 pb-2 mb-3.5 border-b border-[#1e2432]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-[2px] bg-[#38bdf8] inline-block shrink-0" />
                  <h3 className="text-[11px] font-mono font-extrabold text-[#38bdf8] uppercase tracking-[0.2em]">
                    {category}
                  </h3>
                </div>
                <span className="text-[9.5px] font-mono font-bold text-[#64748b] tabular-nums">
                  {itemsInCategory.length}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sf-modal-grid">
                {itemsInCategory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      onClose();
                    }}
                    className="sf-item-card group"
                  >
                    <div className="sf-item-stage">
                      <div className="sf-item-bay">
                        {item.imageUrl ? (
                          <AppImage
                            idKey={item.id}
                            fallbackUrl={item.imageUrl}
                            alt={item.name}
                            className="sf-item-img w-14 h-14 object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] group-hover:scale-110 transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded bg-[#1b2230] border border-[#2a3448]" />
                        )}
                      </div>
                    </div>

                    <div className="sf-item-foot">
                      <span
                        className="text-[11px] font-bold text-[#cbd5e1] group-hover:text-[#38bdf8] transition-colors block truncate"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}

          {filteredItems.length === 0 && (
            <div className="sf-plate-subwell py-12 text-center font-mono text-xs text-[#7c8596] uppercase tracking-wider">
              No items match "{searchTerm}"
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
