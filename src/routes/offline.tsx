import { createFileRoute } from "@tanstack/react-router";
import { NoticePage } from "@/components/patron/NoticePage";
import { SignArt } from "@/components/patron/site/art";

export const Route = createFileRoute("/offline")({
  component: Offline,
});

function Offline() {
  return (
    <NoticePage
      title="You’re offline."
      text="The till keeps working offline; stamps sync when you reconnect."
      art={<SignArt />}
    />
  );
}
