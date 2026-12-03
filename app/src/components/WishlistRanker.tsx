import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Item } from '@cc/shared';
import { imageUrl } from '../config.js';

function RankRow({
  item,
  rank,
  last,
  onMove,
}: {
  item: Item;
  rank: number;
  last: boolean;
  onMove: (to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const src = imageUrl(item.imageKey);
  return (
    <li
      ref={setNodeRef}
      className={`rank-row card${isDragging ? ' rank-row--dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button type="button" ref={setActivatorNodeRef} className="rank-row__handle" aria-label={`Drag ${item.name}`} {...attributes} {...listeners}>
        ≡
      </button>
      <span className="rank-row__rank">{rank}</span>
      <span className="rank-row__thumb">{src === null ? item.name.slice(0, 1) : <img src={src} alt="" loading="lazy" />}</span>
      <span className="rank-row__name">{item.name}</span>
      <span className="rank-row__moves">
        <button type="button" className="btn btn--small btn--ghost" disabled={rank === 1} onClick={() => onMove(0)}>
          Top
        </button>
        <button type="button" className="btn btn--small btn--ghost" aria-label="Move up" disabled={rank === 1} onClick={() => onMove(rank - 2)}>
          ↑
        </button>
        <button type="button" className="btn btn--small btn--ghost" aria-label="Move down" disabled={last} onClick={() => onMove(rank)}>
          ↓
        </button>
      </span>
    </li>
  );
}

export function WishlistRanker({ items, onChange }: { items: Item[]; onChange: (itemIds: string[]) => void }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map((i) => i.id);

  function move(from: number, to: number) {
    if (from !== to) onChange(arrayMove(ids, from, to));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over !== null) move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="rank-list">
          {items.map((item, index) => (
            <RankRow key={item.id} item={item} rank={index + 1} last={index === items.length - 1} onMove={(to) => move(index, to)} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
