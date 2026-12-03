import { createFileRoute } from "@tanstack/react-router";
import { NoticePage } from "@/components/patron/NoticePage";
import { GiftArt } from "@/components/patron/site/art";

export const Route = createFileRoute("/link-expired")({
  component: LinkExpired,
});

function LinkExpired() {
  return (
    <NoticePage
      title="This link has expired."
      text="Ask the restaurant for a fresh link or opt-out code."
      art={<GiftArt />}
    />
  );
}
