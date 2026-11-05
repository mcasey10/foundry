import type { ReactNode } from "react";
import type { VariantValue } from "../../definitions/components";
import "./Button.css";

export interface ButtonProps {
  kind?: VariantValue<"Button", "Kind">;
  disabled?: boolean;
  onPress?: () => void;
  label: ReactNode;
}

export function Button({ kind = "primary", disabled = false, onPress, label }: ButtonProps) {
  return (
    <button type="button" className={`tin-button tin-button--${kind}`} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  );
}
