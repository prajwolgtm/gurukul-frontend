import { useLanguage } from '../i18n/language';

export default function OptionTileGrid({
  items,
  selected = [],
  onToggle,
  getLabel,
  getMeta,
  emptyText = 'No options available',
  columns = 'auto',
  disabled = false
}) {
  const { t: translateLabel } = useLanguage();
  return (
    <div className={`option-tile-grid option-tile-grid-${columns}`}>
      {items.length === 0 ? (
        <div className="option-empty-state">{translateLabel(emptyText)}</div>
      ) : (
        items.map(item => {
          const value = item.value || item._id || item.id;
          const active = selected.includes(value);
          return (
            <button
              type="button"
              key={value}
              className={`option-tile ${active ? 'selected' : ''}`}
              onClick={() => !disabled && onToggle(value)}
              disabled={disabled}
              aria-pressed={active}
            >
              <span className="option-check">{active ? translateLabel("On") : ''}</span>
              <span>
                <strong>{getLabel(item)}</strong>
                {getMeta && <small>{getMeta(item)}</small>}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
