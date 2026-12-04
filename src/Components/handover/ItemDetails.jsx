import React from 'react';
import SafeLink from './SafeLink';
import { PHONE_KINDS } from './itemTypes';

// Compact details for a checklist row, from the case row's `item_detail` (never contains secrets).
export default function ItemDetails({ detail }) {
  if (!detail) return null;
  const phoneKind = PHONE_KINDS.find((k) => k.value === detail.phone_kind)?.label;
  const phone = detail.phone_number
    ? [detail.phone_number, phoneKind, detail.voxbay_ref && `Voxbay ref ${detail.voxbay_ref}`].filter(Boolean).join(' - ')
    : '';
  const asset = detail.asset_summary;
  const assetText = asset
    ? [asset.name, asset.serial_number && `S/N ${asset.serial_number}`].filter(Boolean).join(' - ')
    : '';

  if (!detail.details && !phone && !assetText && !detail.url && !detail.file_url) return null;

  return (
    <div className="mt-1 space-y-0.5 text-sm text-gray-600">
      {detail.details && <p className="break-words whitespace-pre-line">{detail.details}</p>}
      {phone && <p>{phone}</p>}
      {assetText && <p>{assetText}</p>}
      {detail.url && <p><SafeLink href={detail.url}>{detail.url}</SafeLink></p>}
      {detail.file_url && <p><SafeLink href={detail.file_url}>Download file</SafeLink></p>}
    </div>
  );
}
