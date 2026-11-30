import { useId, useState, type ReactNode } from "react";
import { ImagePlus } from "lucide-react";

/**
 * A picture upload that looks like something to press: a large box with an icon, what to pick and
 * the size limit. Tap or click to choose a file, or drag one onto it. The real file input sits on
 * top, so keyboards and screen readers use the normal control.
 */
export function FilePicker({
  label,
  hint,
  accept,
  multiple = false,
  disabled = false,
  preview,
  onFiles,
}: {
  /** What the owner is choosing, for example "Choose a banner picture". */
  label: string;
  /** File types and size, for example "JPG, PNG or WebP, up to 2 MB". */
  hint: string;
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  /** A small picture of what is stored now, shown inside the box. */
  preview?: ReactNode;
  onFiles: (files: FileList) => void;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <div
      className={`file-picker${over ? " is-over" : ""}${disabled ? " is-disabled" : ""}`}
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (!disabled && event.dataTransfer.files.length > 0) onFiles(event.dataTransfer.files);
      }}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          if (event.target.files && event.target.files.length > 0) onFiles(event.target.files);
          event.target.value = "";
        }}
      />
      {preview ? <span className="file-picker-preview">{preview}</span> : null}
      <span className="file-picker-icon" aria-hidden="true">
        <ImagePlus size={24} />
      </span>
      <span className="file-picker-copy">
        <label htmlFor={id}>{label}</label>
        <small id={`${id}-hint`}>{hint}. Tap to choose, or drag a file here.</small>
      </span>
    </div>
  );
}
