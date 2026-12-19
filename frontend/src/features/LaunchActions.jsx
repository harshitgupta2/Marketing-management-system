import { Button } from "../components/ui/Button.jsx";

export function LaunchActions({ canLaunch, onLaunch, launched }) {
  if (launched) return <p className="text-sm font-semibold text-success">Launch status: Launched</p>;
  return (
    <Button type="button" disabled={!canLaunch} onClick={onLaunch}>
      Launch campaign
    </Button>
  );
}
