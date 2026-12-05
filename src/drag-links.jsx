import { useEffect, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor,
  rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { SidebarMenuButton, useSidebar } from 'glisse';
import { Icon } from './icons.jsx';

const measuring = { droppable: { strategy: MeasuringStrategy.Always } };
const hold = { activationConstraint: { delay: 350, tolerance: 8 } };
const keyboard = { keyboardCodes: { start: ['Space'], end: ['Space'], cancel: ['Escape'] } };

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
  const clickGuard = useRef(null);
  const sensors = useSensors(
    useSensor(MouseSensor, hold),
    useSensor(TouchSensor, hold),
    useSensor(KeyboardSensor, keyboard),
  );

  useEffect(() => () => clickGuard.current?.(), []);

  function start({ active, activatorEvent }) {
    const anchor = activatorEvent.target.closest?.('a[data-draggable-link]');
    if (anchor && activatorEvent.type !== 'keydown') {
      clickGuard.current?.();
      // A browser can still follow the anchor after a hold that ends on it.
      const release = () => {
        window.removeEventListener('click', blockClick, true);
        window.removeEventListener('pointerdown', release, true);
        clickGuard.current = null;
      };
      const blockClick = (event) => {
        if (event.detail > 0 && anchor.contains(event.target)) event.preventDefault();
        release();
      };
      clickGuard.current = release;
      window.addEventListener('click', blockClick, true);
      window.addEventListener('pointerdown', release, { capture: true, once: true });
    }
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

export function LinkAnchor({ link, url, movable, children }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `link-${link.id}`, data: { link }, disabled: !movable, attributes: { role: 'link' },
  });
  if (!url) return <div className="invalid-link">{children}</div>;

  return (
    <a
      {...(movable ? attributes : {})}
      {...listeners}
      ref={setNodeRef}
      className="link-target"
      href={url}
      rel="noreferrer"
      draggable={movable ? false : undefined}
      data-draggable-link={movable || undefined}
      data-dragging={isDragging || undefined}
      aria-label={`${link.title}を開く`}
      title={movable ? '長押ししてフォルダーへ移動' : undefined}
    >
      {children}
    </a>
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
