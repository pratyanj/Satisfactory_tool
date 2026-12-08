import React from 'react';
import { Check } from 'lucide-react';
import { AppImage } from '../Common/AppImage';

interface MamNodePlateProps {
  name: string;
  imageKey: string;
  fallbackUrl?: string;
  isDone: boolean;
}

/**
 * Shared machined gunmetal node plate content (hazard + title strip above,
 * 3D mitered metal frame + image bay below) used in both 2D and 3D M.A.M. views.
 */
export function MamNodePlate({
  name,
  imageKey,
  fallbackUrl,
  isDone,
}: MamNodePlateProps) {
  return (
    <>
      {/* Top Header Strip: Hazard Icon + Name */}
      <div className="mam-card-head">
        <span className="ib-plate-hazard mam-card-hazard" aria-hidden="true" />
        <span className="mam-card-title">{name}</span>
      </div>

      {/* Bottom 3D Mitered Metal Showcase Frame + Image */}
      <div className="mam-card-stage">
        <div className="mam-card-bay">
          <AppImage
            idKey={imageKey}
            fallbackUrl={fallbackUrl}
            alt={name}
            className="mam-card-img"
          />
          {isDone && (
            <span className="mam3d-node-done-pip" title="Researched">
              <Check size={10} />
            </span>
          )}
        </div>
      </div>
    </>
  );
}
