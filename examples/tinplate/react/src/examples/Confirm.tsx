import { Badge, Button } from "tinplate-react";
import "./Confirm.css";

export function Confirm() {
  return (
    <div className="tin-space-row confirm">
      <Badge tone="bad" text="Unsaved" />
      <Button kind="primary" label="Save draft" />
      <Button kind="secondary" label="Cancel" />
    </div>
  );
}
