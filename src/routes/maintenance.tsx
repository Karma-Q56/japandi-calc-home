import { createFileRoute } from "@tanstack/react-router";
import { NoticePage } from "@/components/patron/NoticePage";
import { StampToolArt } from "@/components/patron/site/art";

export const Route = createFileRoute("/maintenance")({
  component: Maintenance,
});

function Maintenance() {
  return (
    <NoticePage
      title="Quick maintenance."
      text="We’ll be back shortly. Demo data on this device is safe."
      art={<StampToolArt />}
    />
  );
}
