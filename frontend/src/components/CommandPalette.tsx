import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button, Modal } from "./ui";

interface CommandAction {
  id: string;
  label: string;
  description: string;
  path: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: CommandAction[];
}

export function CommandPalette({ open, onClose, actions }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const filteredActions = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return actions;
    return actions.filter((item) =>
      [item.label, item.description, item.path].some((field) => field.toLowerCase().includes(value)),
    );
  }, [actions, query]);

  return (
    <Modal
      open={open}
      onClose={() => {
        setQuery("");
        onClose();
      }}
      title="Command palette"
      description="Jump between workspaces, reports, and analyst views with a single shortcut."
      size="lg"
      footer={(
        <div className="command-palette-footer">
          <span>Tip: press Cmd/Ctrl + K from anywhere</span>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    >
      <div className="command-palette">
        <input
          className="command-palette-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search pages, tools, and flows"
          autoFocus
        />
        <div className="command-palette-results">
          {filteredActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="command-palette-item"
              onClick={() => {
                navigate(action.path);
                setQuery("");
                onClose();
              }}
            >
              <div>
                <strong>{action.label}</strong>
                <p>{action.description}</p>
              </div>
              <span>{action.path}</span>
            </button>
          ))}
          {filteredActions.length === 0 ? (
            <div className="empty-inline-state">No matching commands. Try a route like “evidence” or “reports”.</div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
