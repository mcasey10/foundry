import { Badge, Button } from "tinplate-react";

export function Confirm() {
  return (
    <div className="tin-space-row">
      <Badge tone="bad" text="Unsaved" />
      <Button kind="primary" label="Save draft" />
      <Button kind="secondary" label="Cancel" />
    </div>
  );
}
