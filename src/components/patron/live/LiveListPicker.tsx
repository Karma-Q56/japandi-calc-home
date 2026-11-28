import { useState } from "react";
import { countLabel } from "@/lib/count-label";
import { safely } from "@/lib/server-call";
import { addToListFn, createListFn } from "@/server/live-lists-fns";

type Props = {
  lists: Array<{ id: string; name: string; guestCount: number }>;
  selecting: boolean;
  selected: string[];
  /** Every guest the current search and filter match, across all pages. */
  matching: string[];
  onSelecting: (selecting: boolean) => void;
  onSelected: (ids: string[]) => void;
  onSaved: () => void;
};

/** Pick guests on the live Customers screen and save them to a list. */
export function LiveListPicker(props: Props) {
  const { lists, selecting, selected, matching } = props;
  const [name, setName] = useState("");
  const [listId, setListId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const allPicked = matching.length > 0 && matching.every((id) => selected.includes(id));

  async function save(work: () => Promise<{ ok: boolean; message?: string }>, done: string) {
    setBusy(true);
    setMessage("");
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message ?? "The list was not saved. Try again.");
      return;
    }
    setMessage(done);
    setName("");
    setListId("");
    props.onSelected([]);
    props.onSaved();
  }

  return (
    <>
      <div className="customer-list-actions">
        <button
          className="builder-secondary"
          type="button"
          onClick={() => props.onSelecting(!selecting)}
        >
          {selecting ? "Done selecting" : "Select guests for a list"}
        </button>
        {selecting && (
          <button
            className="builder-secondary"
            type="button"
            onClick={() =>
              props.onSelected(
                allPicked
                  ? selected.filter((id) => !matching.includes(id))
                  : [...new Set([...selected, ...matching])],
              )
            }
          >
            Select all matching ({matching.length})
          </button>
        )}
      </div>
      {selecting && (
        <div className="customer-list-actions">
          <p className="demo-data-note">{countLabel(selected.length, "guest")} selected</p>
          <label className="builder-field">
            New list name
            <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
          </label>
          <button
            className="builder-primary"
            type="button"
            disabled={busy || selected.length === 0 || !name.trim()}
            onClick={() =>
              void save(
                () => safely(createListFn({ data: { name, membershipIds: selected } })),
                `Saved ${name.trim()}.`,
              )
            }
          >
            Save as new list
          </button>
          {lists.length > 0 && (
            <>
              <label className="builder-field">
                Existing list
                <select value={listId} onChange={(event) => setListId(event.target.value)}>
                  <option value="">Choose a list</option>
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name} ({list.guestCount})
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="builder-primary"
                type="button"
                disabled={busy || selected.length === 0 || !listId}
                onClick={() =>
                  void save(
                    () => safely(addToListFn({ data: { id: listId, membershipIds: selected } })),
                    `Added to ${lists.find((list) => list.id === listId)?.name ?? "the list"}.`,
                  )
                }
              >
                Add to this list
              </button>
            </>
          )}
        </div>
      )}
      {message && (
        <p className="builder-message" role="status">
          {message}
        </p>
      )}
    </>
  );
}
