import { useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor,
  rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { Button, SidebarMenuButton, useSidebar } from 'glisse';
import { Icon } from './icons.jsx';

const measuring = { droppable: { strategy: MeasuringStrategy.Always } };

function folderCollision(args) {
  const targets = args.droppableContainers.filter(({ data }) => data.current.folderId !== args.active.data.current.link.folder_id);
  if (!args.pointerCoordinates) return rectIntersection({ ...args, droppableContainers: targets });
  const { x, y } = args.pointerCoordinates;
  const row = document.elementFromPoint(x, y)?.closest('[data-folder-drop]');
  const target = targets.find(({ id }) => id === row?.dataset.folderDrop);
  return target ? [{ id: target.id }] : [];
}

export function LinkDragContext({ children, onMove }) {
  const sidebar = useSidebar();
  const [dragged, setDragged] = useState(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 7 } }),
    useSensor(KeyboardSensor),
  );

  function start({ active }) {
    setDragged(active.data.current.link);
    if (sidebar.isMobile) sidebar.setOpenMobile(true);
    else sidebar.setOpen(true);
  }

  function clear() {
    setDragged(null);
    if (sidebar.isMobile) sidebar.setOpenMobile(false);
  }

  function drop({ active, over }) {
    clear();
    if (over) onMove(active.data.current.link, over.data.current.folderId);
  }

  return (
    <DndContext
      sensors={sensors}
      measuring={measuring}
      collisionDetection={folderCollision}
      onDragStart={start}
      onDragCancel={clear}
      onDragEnd={drop}
      accessibility={{
        screenReaderInstructions: { draggable: 'スペースキーで持ち上げ、矢印キーでフォルダーへ移動し、スペースキーで置きます。Escキーで取り消せます。' },
        announcements: {
          onDragStart: ({ active }) => `「${active.data.current.link.title}」を移動中です。`,
          onDragOver: ({ over }) => over ? `移動先は「${over.data.current.name}」です。` : undefined,
          onDragEnd: ({ over }) => over ? 'リンクを置きました。' : 'リンクの移動を取り消しました。',
          onDragCancel: () => 'リンクの移動を取り消しました。',
        },
      }}
    >
      {children}
      <DragOverlay dropAnimation={null} style={{ pointerEvents: 'none' }}>
        {dragged && <div className="drag-preview"><Icon name="link" /><span>{dragged.title}</span></div>}
      </DragOverlay>
    </DndContext>
  );
}

export function LinkDragHandle({ link, disabled }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `link-${link.id}`, data: { link }, disabled });
  return (
    <Button
      {...attributes}
      {...listeners}
      ref={setNodeRef}
      size="sm"
      className="link-drag-handle"
      data-dragging={isDragging || undefined}
      icon={<Icon name="grip" />}
      aria-label={`${link.title}をドラッグして移動`}
      title="ドラッグしてフォルダーへ移動"
      disabled={disabled}
    />
  );
}

export function FolderDropRow({ value, name, visible = true, children }) {
  const id = `folder-${value}`;
  const folderId = value === 'unfiled' ? null : value;
  const { active, setNodeRef, isOver } = useDroppable({ id, data: { folderId, name }, disabled: !visible });
  const canMoveHere = active && active.data.current.link.folder_id !== folderId;
  return (
    <SidebarMenuButton
      ref={setNodeRef}
      value={value}
      title={name}
      data-folder-drop={id}
      data-drop-ready={canMoveHere || undefined}
      data-drop-over={canMoveHere && isOver || undefined}
    >
      {children}
    </SidebarMenuButton>
  );
}
