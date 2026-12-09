import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import React from 'react';
import { BentoSpan, HomeBlockId } from '../types';

interface SortableBentoItemProps {
  id: HomeBlockId;
  label: string;
  span: BentoSpan;
  editMode: boolean;
  onChangeSpan: (span: BentoSpan) => void;
  onHide: () => void;
  children: React.ReactNode;
}

const SPAN_OPTIONS: { value: BentoSpan; label: string }[] = [
  { value: 4, label: '1/3' },
  { value: 6, label: '1/2' },
  { value: 8, label: '2/3' },
  { value: 12, label: '全宽' },
];

export const SortableBentoItem: React.FC<SortableBentoItemProps> = ({
  id,
  label,
  span,
  editMode,
  onChangeSpan,
  onHide,
  children,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: !editMode });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 40 : undefined,
    opacity: isDragging ? 0.86 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`mo-bento-item mo-span-${span} ${editMode ? 'editing' : ''} ${
        isDragging ? 'dragging' : ''
      }`}
    >
      {editMode && (
        <div className="mo-bento-toolbar">
          <button
            type="button"
            className="mo-bento-handle"
            {...attributes}
            {...listeners}
            title="按住拖动调整顺序"
          >
            <span className="mo-mono">⋮⋮</span>
            <span>{label}</span>
          </button>

          <div className="mo-bento-actions">
            <div className="mo-bento-sizes">
              {SPAN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`mo-canvas-chip ${span === opt.value ? 'active' : ''}`}
                  onClick={() => onChangeSpan(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mo-bento-hide"
              onClick={onHide}
              title="从主页隐藏此积木"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div className="mo-bento-content">{children}</div>
    </div>
  );
};
