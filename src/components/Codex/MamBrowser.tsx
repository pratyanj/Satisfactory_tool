import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
  Cpu,
  FileText,
  GitBranch,
  HelpCircle,
  Package,
  Sparkles,
} from 'lucide-react';
import { buildings, items, mam, type MamNode, type MamTree } from '../../engine/data';
import { AppImage } from '../Common/AppImage';
import { Mam2DRoadmap } from './Mam2DRoadmap';
import { Mam3DRoadmap } from './Mam3DRoadmap';
import {
  loadCompletedMamNodes,
  resolveMamNodeMedia,
  resolveMamUnlockMedia,
  saveCompletedMamNodes,
} from './mamUtils';

interface Props {
  onBack: () => void;
  onNavigateItem: (itemId: string) => void;
  onNavigateBuilding: (buildingId: string) => void;
}

export function MamBrowser({ onBack, onNavigateItem, onNavigateBuilding }: Props) {
  const [selectedTreeKey, setSelectedTreeKey] = useState<string>('caterium');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewDimension, setViewDimension] = useState<'3d' | '2d'>('3d');
  const [completedNodes, setCompletedNodes] = useState<Set<string>>(() =>
    loadCompletedMamNodes()
  );

  const currentTree: MamTree | undefined = mam[selectedTreeKey];

  useEffect(() => {
    saveCompletedMamNodes(completedNodes);
  }, [completedNodes]);

  // Auto-select first node when switching research trees
  useEffect(() => {
    if (currentTree && currentTree.nodes.length > 0) {
      setSelectedNodeId(currentTree.nodes[0].id);
    } else {
      setSelectedNodeId(null);
    }
  }, [selectedTreeKey, currentTree]);

  const selectedNode: MamNode | null = useMemo(
    () => currentTree?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [currentTree, selectedNodeId]
  );

  const selectedMedia = useMemo(
    () => (selectedNode ? resolveMamNodeMedia(selectedNode, currentTree?.icon) : null),
    [selectedNode, currentTree?.icon]
  );

  const totalNodes = useMemo(
    () => Object.values(mam).reduce((sum, t) => sum + t.nodes.length, 0),
    []
  );

  const relatedNodes = useMemo(() => {
    if (!currentTree || !selectedNode) return { parents: [] as MamNode[], children: [] as MamNode[] };
    const byId = new Map(currentTree.nodes.map((n) => [n.id, n]));
    const parents = selectedNode.parents
      .map((pid) => byId.get(pid))
      .filter((n): n is MamNode => Boolean(n));
    const children = currentTree.nodes.filter((n) => n.parents.includes(selectedNode.id));
    return { parents, children };
  }, [currentTree, selectedNode]);

  const toggleNodeCompleted = useCallback((nodeId: string) => {
    setCompletedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const overallPct = totalNodes > 0 ? Math.round((completedNodes.size / totalNodes) * 100) : 0;
  const isSelectedDone = selectedNode ? completedNodes.has(selectedNode.id) : false;

  return (
    <div className="mam-root">
      {/* ── Unified Machined Top Header (matches ItemDetail / BuildingDetail) ── */}
      <div className="ib-topbar">
        <div className="ib-topbar-inner mam-topbar-inner">
          <div className="ib-topbar-left">
            <button type="button" className="cdx-back-btn ib-back-btn" onClick={onBack}>
              <ArrowLeft size={13} />
              <span>Hub</span>
            </button>
            <span className="ib-plate-hazard" aria-hidden="true" />
            <span className="ib-topbar-title">FICSIT // M.A.M. RESEARCH</span>
            {currentTree && <span className="id-breadcrumb">/ {currentTree.name}</span>}
          </div>

          <div className="mam-topbar-right">
            <div className="hub-overall-pill" title="M.A.M. research nodes marked completed">
              <Cpu size={12} className="hub-overall-icon" />
              <span>
                {completedNodes.size}/{totalNodes}
              </span>
              <span className="hub-overall-pct">{overallPct}%</span>
            </div>
            <div className="ib-topbar-status">
              <span className="ib-status-dot" />
              <span>{viewDimension === '3d' ? 'HOLO-DECK // 3D ACTIVE' : 'SCHEMATIC // 2D ACTIVE'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main 3-Column Machined Hardware Console ── */}
      <div className="mam-console-body">
        {/* Left Rail: Research Trees */}
        <aside className="mam-rail" aria-label="M.A.M. Research Trees">
          <div className="mam-rail-head">
            <span className="ib-plate-hazard" aria-hidden="true" />
            <span>RESEARCH TREES</span>
            <span className="mam-rail-badge">{Object.keys(mam).length}</span>
          </div>

          <div className="mam-rail-list">
            {Object.entries(mam).map(([key, tree]) => {
              const isActive = selectedTreeKey === key;
              const doneCount = tree.nodes.filter((n) => completedNodes.has(n.id)).length;
              const total = tree.nodes.length;
              const pct = total > 0 ? (doneCount / total) * 100 : 0;
              const isAllDone = total > 0 && doneCount === total;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedTreeKey(key)}
                  className={`mam-tree-btn ${isActive ? 'is-active' : ''} ${
                    isAllDone ? 'is-complete' : ''
                  }`}
                >
                  <div className="mam-tree-btn-inner">
                    <div className="mam-tree-icon-well">
                      <AppImage
                        idKey={tree.icon}
                        alt={tree.name}
                        className="mam-tree-icon"
                      />
                    </div>
                    <div className="mam-tree-meta">
                      <div className="mam-tree-name">{tree.name}</div>
                      <div className="mam-tree-sub">
                        <span>{total} Nodes</span>
                        <span className="mam-tree-count">
                          {isAllDone ? (
                            <CheckCircle2 size={11} className="mam-tree-done-ico" />
                          ) : (
                            `${doneCount}/${total}`
                          )}
                        </span>
                      </div>
                      <div className="mam-tree-progress-track">
                        <div
                          className="mam-tree-progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Stage: Interactive 3D / 2D Roadmap */}
        <section className="mam-stage" aria-label="Research Roadmap">
          <div className="mam-stage-plate">
            {currentTree ? (
              viewDimension === '3d' ? (
                <Mam3DRoadmap
                  treeKey={selectedTreeKey}
                  tree={currentTree}
                  selectedNodeId={selectedNodeId}
                  completedNodes={completedNodes}
                  onSelectNode={setSelectedNodeId}
                  onSwitchTo2D={() => setViewDimension('2d')}
                />
              ) : (
                <Mam2DRoadmap
                  treeKey={selectedTreeKey}
                  tree={currentTree}
                  selectedNodeId={selectedNodeId}
                  completedNodes={completedNodes}
                  onSelectNode={setSelectedNodeId}
                  onSwitchTo3D={() => setViewDimension('3d')}
                />
              )
            ) : (
              <div className="mam-empty-state">No research tree selected.</div>
            )}
          </div>
        </section>

        {/* Right Inspector: Machined Hardware Spec Plates */}
        <aside className="mam-inspector" aria-label="Research Node Inspector">
          {selectedNode ? (
            <div className="mam-inspector-stack">
              {/* Node Hero Card Plate */}
              <div className="mam-plate">
                <div className="sf-item-hero-header">
                  <div className="sf-item-hero-title-wrap">
                    <span className="ib-plate-hazard" aria-hidden="true" />
                    <span className="sf-item-hero-title">
                      {selectedNode.name.toUpperCase()}
                    </span>
                  </div>
                  <span
                    className={`sf-item-hero-cat-tag ${
                      isSelectedDone ? 'mam-tag-done' : ''
                    }`}
                  >
                    {isSelectedDone ? 'RESEARCHED' : 'NODE'}
                  </span>
                </div>

                <div className="mam-hero-body">
                  <div className="mam-hero-img-wrap">
                    {selectedMedia && (
                      <AppImage
                        idKey={selectedMedia.imageKey}
                        fallbackUrl={selectedMedia.fallbackUrl}
                        alt={selectedNode.name}
                        className="mam-hero-img"
                      />
                    )}
                  </div>

                  <div className="mam-hero-summary">
                    <div className="mam-hero-stat-row">
                      <span className="mam-hero-stat-lbl">COSTS</span>
                      <span className="mam-hero-stat-val">
                        {selectedNode.cost.length > 0 ? selectedNode.cost.length : 'FREE'}
                      </span>
                    </div>
                    <div className="mam-hero-stat-row">
                      <span className="mam-hero-stat-lbl">UNLOCKS</span>
                      <span className="mam-hero-stat-val">
                        {selectedNode.unlocks.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleNodeCompleted(selectedNode.id)}
                      className={`mam-research-toggle ${isSelectedDone ? 'is-done' : ''}`}
                    >
                      {isSelectedDone ? <Check size={13} /> : <Circle size={13} />}
                      <span>{isSelectedDone ? 'Researched' : 'Mark Researched'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Description Plate (reuses bld-desc-plate) */}
              {selectedNode.description && (
                <div className="bld-desc-plate">
                  <div className="bld-desc-head">
                    <FileText size={11} />
                    <span>SPECIFICATION NOTES</span>
                  </div>
                  <div className="bld-desc-body">{selectedNode.description}</div>
                </div>
              )}

              {/* Analysis Cost Plate */}
              <div className="bld-desc-plate">
                <div className="bld-desc-head">
                  <Package size={11} />
                  <span>ANALYSIS COST</span>
                  <span className="mam-head-count">{selectedNode.cost.length}</span>
                </div>
                <div className="mam-plate-list">
                  {selectedNode.cost.length === 0 ? (
                    <div className="mam-free-banner">
                      NO MATERIALS REQUIRED — INSTANT ANALYSIS
                    </div>
                  ) : (
                    selectedNode.cost.map((c, idx) => {
                      const isKnownItem = Boolean(c.itemId && items[c.itemId]);
                      return (
                        <button
                          key={`${c.name}-${idx}`}
                          type="button"
                          onClick={() => isKnownItem && c.itemId && onNavigateItem(c.itemId)}
                          disabled={!isKnownItem}
                          className="bld-cost-card mam-cost-row"
                        >
                          <div className="bld-cost-img-well">
                            {c.itemId ? (
                              <AppImage
                                idKey={c.itemId}
                                fallbackUrl={items[c.itemId]?.imageUrl}
                                alt={c.name}
                                className="bld-cost-img"
                              />
                            ) : (
                              <HelpCircle size={18} className="text-slate-500" />
                            )}
                          </div>
                          <div className="bld-cost-meta">
                            <span className="bld-cost-name">{c.name}</span>
                            <span className="bld-cost-sub">
                              {isKnownItem ? 'View Item Spec' : 'Research Artifact'}
                            </span>
                          </div>
                          <span className="bld-cost-qty">x{c.amount}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Unlocks / Rewards Plate */}
              {selectedNode.unlocks.length > 0 && (
                <div className="bld-desc-plate">
                  <div className="bld-desc-head">
                    <Sparkles size={11} />
                    <span>UNLOCKS & REWARDS</span>
                    <span className="mam-head-count">{selectedNode.unlocks.length}</span>
                  </div>
                  <div className="mam-plate-list">
                    {selectedNode.unlocks.map((u, idx) => {
                      const isItem = u.type === 'item' && u.id && items[u.id];
                      const isBuilding = u.type === 'building' && u.id && buildings[u.id];
                      const clickable = Boolean(isItem || isBuilding);

                      const handleUnlockClick = () => {
                        if (isItem && u.id) onNavigateItem(u.id);
                        else if (isBuilding && u.id) onNavigateBuilding(u.id);
                      };

                      const unlockMedia = resolveMamUnlockMedia(u, selectedMedia?.imageKey);

                      return (
                        <button
                          key={`${u.name}-${idx}`}
                          type="button"
                          onClick={handleUnlockClick}
                          disabled={!clickable}
                          className="bld-cost-card mam-cost-row"
                        >
                          <div className="bld-cost-img-well">
                            <AppImage
                              idKey={unlockMedia.imageKey}
                              fallbackUrl={unlockMedia.fallbackUrl}
                              alt={u.name}
                              className="bld-cost-img"
                            />
                          </div>
                          <div className="bld-cost-meta">
                            <span className="bld-cost-name">{u.name}</span>
                            <span className="bld-cost-sub">{u.type.toUpperCase()}</span>
                          </div>
                          {clickable && (
                            <ArrowUpRight size={14} className="mam-nav-arrow" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Prerequisites & Follow-ups Quick Jump */}
              {(relatedNodes.parents.length > 0 || relatedNodes.children.length > 0) && (
                <div className="bld-desc-plate">
                  <div className="bld-desc-head">
                    <GitBranch size={11} />
                    <span>TREE LINKS</span>
                  </div>
                  <div className="mam-links-body">
                    {relatedNodes.parents.length > 0 && (
                      <div className="mam-links-group">
                        <span className="mam-links-label">PREREQUISITES</span>
                        <div className="mam-links-chips">
                          {relatedNodes.parents.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedNodeId(p.id)}
                              className="mam-link-chip"
                            >
                              {p.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {relatedNodes.children.length > 0 && (
                      <div className="mam-links-group">
                        <span className="mam-links-label">UNLOCKS NEXT</span>
                        <div className="mam-links-chips">
                          {relatedNodes.children.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setSelectedNodeId(c.id)}
                              className="mam-link-chip is-child"
                            >
                              {c.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mam-empty-state">
              <HelpCircle size={28} className="text-slate-600" />
              <span>Select a research node on the 3D Holo-Deck to inspect costs and rewards.</span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
