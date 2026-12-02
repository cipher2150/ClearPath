import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import type { Currency, Debt } from '../../engine/types';
import { formatMoney, formatPercent } from '../../lib/format';

function SortableDebt({ debt, position, currency }: { debt: Debt; position: number; currency: Currency }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: debt.id });
  return (
    <ListItem
      ref={setNodeRef}
      divider
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
        position: 'relative',
        zIndex: isDragging ? 1 : undefined,
      }}
      sx={{ bgcolor: 'background.paper', gap: 1 }}
    >
      <IconButton
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${debt.name}, position ${position} of the order`}
        sx={{ cursor: 'grab', touchAction: 'none' }}
      >
        <DragIndicatorIcon />
      </IconButton>
      <ListItemText
        primary={`${position}. ${debt.name}`}
        secondary={`${formatMoney(debt.balance, currency)} at ${formatPercent(debt.apr)}`}
      />
    </ListItem>
  );
}

/** Sortable list for the custom strategy: drag with a pointer, or Space + arrow keys, with spoken updates. */
export default function CustomOrderList({
  debts,
  order,
  currency,
  onChange,
}: {
  debts: Debt[];
  order: string[];
  currency: Currency;
  onChange: (order: string[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = new Map(debts.map((d) => [d.id, d]));
  const listed = order.filter((id) => byId.has(id));
  const items = [...listed, ...debts.map((d) => d.id).filter((id) => !listed.includes(id))];
  const nameOf = (id: UniqueIdentifier) => byId.get(String(id))?.name ?? 'Debt';
  const positionOf = (id: UniqueIdentifier) => items.indexOf(String(id)) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}. It is in position ${positionOf(active.id)} of ${items.length}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to position ${positionOf(over.id)} of ${items.length}.` : `${nameOf(active.id)} is no longer over the list.`,
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} dropped at position ${positionOf(over.id)} of ${items.length}.` : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving cancelled. ${nameOf(active.id)} stays in position ${positionOf(active.id)}.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange(arrayMove(items, items.indexOf(String(active.id)), items.indexOf(String(over.id))));
  };

  return (
    <Card>
      <CardHeader title="Custom payoff order" subheader="Extra money goes to the first debt, then the next. Drag, or focus a handle and press Space then the arrow keys." />
      <CardContent>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable: 'To pick up a debt, press Space or Enter. Use the up and down arrow keys to move it, Space or Enter to drop it, or Escape to cancel.',
            },
          }}
        >
          <SortableContext items={items} strategy={verticalListSortingStrategy}>
            <List aria-label="Custom payoff order" disablePadding>
              {items.map((id, i) => (
                <SortableDebt key={id} debt={byId.get(id) as Debt} position={i + 1} currency={currency} />
              ))}
            </List>
          </SortableContext>
        </DndContext>
      </CardContent>
    </Card>
  );
}
