import "./Badge.css";

export interface BadgeProps {
  text?: string;
  tone: "good" | "bad";
}

export function Badge({ text = "New", tone }: BadgeProps) {
  return <span className={`tin-badge tin-badge--${tone}`}>{text}</span>;
}
