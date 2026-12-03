import { createFileRoute } from "@tanstack/react-router";
import { NoticePage } from "@/components/patron/NoticePage";
import { CoffeeArt } from "@/components/patron/site/art";

export const Route = createFileRoute("/session-expired")({
  component: SessionExpired,
});

function SessionExpired() {
  return (
    <NoticePage
      title="This demo session expired."
      text="Pick your demo person again from the hub to continue."
      art={<CoffeeArt />}
    />
  );
}
