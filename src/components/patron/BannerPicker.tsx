import { useState } from "react";
import { ConfirmDialog } from "@/components/patron/dash";
import { FilePicker } from "@/components/patron/FilePicker";
import { bannerUploadProblem, shrinkBanner } from "@/lib/banner-photo";

/**
 * The banner picture at the top of the public page, on Your page. Shrinks the photo in the browser
 * and hands the smaller picture to the caller, which keeps it (demo draft) or saves it (live).
 */
export function BannerPicker({
  current,
  onPicked,
  onRemove,
  removeQuestion = "Take the banner picture off your page?",
  note,
}: {
  /** The picture shown now, as a link or data link, or null. */
  current: string | null;
  onPicked: (picture: Blob) => Promise<string | null>;
  onRemove: () => Promise<string | null> | void;
  removeQuestion?: string;
  /** A line under the picker, for example that a new picture still needs publishing. */
  note?: string | undefined;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const wrong = bannerUploadProblem(file);
    if (wrong) {
      setProblem(wrong);
      return;
    }
    setProblem("");
    setBusy(true);
    try {
      const picture = await shrinkBanner(file);
      const refused = await onPicked(picture);
      if (refused) setProblem(refused);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not use this picture. Try another one.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="builder-panel banner-picker" aria-labelledby="banner-picker-title">
      <h2 id="banner-picker-title">Banner picture</h2>
      <p className="te-help">
        The wide photo at the top of your page. Use a photo of your own place or food. Without one,
        your page shows a calm pattern in your colours.
      </p>
      <FilePicker
        label={current ? "Choose a new banner picture" : "Choose a banner picture"}
        hint="JPG, PNG or WebP, up to 8 MB. We make it smaller for you"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        {...(current ? { preview: <img src={current} alt="Your banner picture now" /> } : {})}
        onFiles={(files) => void pick(files[0])}
      />
      {busy && (
        <p className="te-help" role="status">
          Getting your picture ready.
        </p>
      )}
      {note && !busy && (
        <p className="te-help" role="status">
          {note}
        </p>
      )}
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
      {current && !busy && (
        <ConfirmDialog
          label="Remove banner picture"
          question={removeQuestion}
          confirmLabel="Yes, remove it"
          buttonClass="builder-secondary is-danger"
          onConfirm={() => {
            setProblem("");
            void Promise.resolve(onRemove()).then((refused) => {
              if (refused) setProblem(refused);
            });
          }}
        />
      )}
    </section>
  );
}
