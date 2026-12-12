/* ListRow. Styles: ./ListRow.css, loaded through src/styles/ui.css. */
import React from "react";

export function ListRow({ lead, title, meta, trail, onClick }: { lead?: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; trail?: React.ReactNode; onClick?: () => void }) {
  const body = (
    <>
      {lead && <div className="ip-row-lead">{lead}</div>}
      <div className="ip-row-main"><b>{title}</b>{meta && <span className="ip-row-meta">{meta}</span>}</div>
      {trail && <div className="ip-row-trail">{trail}</div>}
    </>
  );
  return onClick
    ? <button type="button" className="ip-row" onClick={onClick} style={{ width: "100%", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>{body}</button>
    : <div className="ip-row">{body}</div>;
}
