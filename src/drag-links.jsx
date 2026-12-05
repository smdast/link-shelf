import { useEffect, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor,
  rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { SidebarMenuButton, useSidebar } from 'glisse';
import { Icon } from './icons.jsx';

const measuring = { droppable: { strategy: MeasuringStrategy.Always } };
const mouseHold = { activationConstraint: { delay: 250, tolerance: 18 } };
const touchHold = { activationConstraint: { delay: 320, tolerance: 14 } };
const keyboard = { keyboardCodes: { start: ['Space'], end: ['Space'], cancel: ['Escape'] } };
const previewModifiers = [({ activatorEvent, draggingNodeRect, transform }) => {
  const point = activatorEvent?.touches?.[0] ?? activatorEvent;
  if (!draggingNodeRect || !Number.isFinite(point?.clientX)) return transform;
  return {
    ...transform,
    x: transform.x + point.clientX - draggingNodeRect.left,
    y: transform.y + point.clientY - draggingNodeRect.top,
  };
}];

function rowAtPoint(x, y) {
  const hit = document.elementFromPoint(x, y);
  const direct = hit?.closest('[data-folder-drop]');
  const menu = hit?.closest('.folder-row-menu');
  const disclosure = hit?.closest('.lg-sidebar-menu-disclosure');
  return direct ?? menu?.querySelector('[data-folder-drop]')
    ?? disclosure?.closest('.folder-branch')?.querySelector(':scope > .folder-row-menu > [data-folder-drop]');
}

function folderCollision(args) {
  if (!args.pointerCoordinates) return rectIntersection(args);
  const { x, y } = args.pointerCoordinates;
  const row = rowAtPoint(x, y);
  const target = args.droppableContainers.find(({ id }) => id === row?.dataset.folderDrop);
  return target ? [{ id: target.id }] : [];
}

export function LinkDragContext({ children, onMove }) {
  const sidebar = useSidebar();
  const [dragged, setDragged] = useState(null);
  const clickGuard = useRef(null);
  const releasePoint = useRef(null);
  const releaseListeners = useRef(null);
  const sensors = useSensors(
    useSensor(MouseSensor, mouseHold),
    useSensor(TouchSensor, touchHold),
    useSensor(KeyboardSensor, keyboard),
  );

  useEffect(() => () => {
    clickGuard.current?.();
    releaseListeners.current?.();
  }, []);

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

      const captureRelease = (event) => {
        const point = event.changedTouches?.[0] ?? event;
        releasePoint.current = { folder: rowAtPoint(point.clientX, point.clientY)?.dataset.folderValue };
      };
      window.addEventListener('mouseup', captureRelease, true);
      window.addEventListener('touchend', captureRelease, true);
      releaseListeners.current = () => {
        window.removeEventListener('mouseup', captureRelease, true);
        window.removeEventListener('touchend', captureRelease, true);
        releaseListeners.current = null;
      };
    }
    setDragged(active.data.current.link);
    if (sidebar.isMobile) sidebar.setOpenMobile(true);
    else sidebar.setOpen(true);
  }

  function clear() {
    releasePoint.current = null;
    releaseListeners.current?.();
    setDragged(null);
    if (sidebar.isMobile) sidebar.setOpenMobile(false);
  }

  function drop({ active, over }) {
    const target = releasePoint.current;
    const folderId = target ? (target.folder === 'unfiled' ? null : target.folder) : over?.data.current.folderId;
    clear();
    if (folderId !== undefined) onMove(active.data.current.link, folderId);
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
      <DragOverlay dropAnimation={null} modifiers={previewModifiers} style={{ pointerEvents: 'none' }}>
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
      onDragStart={movable ? (event) => event.preventDefault() : undefined}
      data-draggable-link={movable || undefined}
      data-dragging={isDragging || undefined}
      aria-label={`${link.title}を開く`}
      title={movable ? '長押ししてフォルダーへ移動' : undefined}
    >
      {children}
    </a>
  );
}

export function FolderDropRow({ value, name, visible = true, hasMenu, onExpand, children }) {
  const id = `folder-${value}`;
  const folderId = value === 'unfiled' ? null : value;
  const { active, setNodeRef, isOver } = useDroppable({ id, data: { folderId, name }, disabled: !visible });
  const canMoveHere = active && active.data.current.link.folder_id !== folderId;

  useEffect(() => {
    if (!isOver || !onExpand) return;
    const timeout = window.setTimeout(onExpand, 450);
    return () => window.clearTimeout(timeout);
  }, [isOver, onExpand]);

  return (
    <SidebarMenuButton
      ref={setNodeRef}
      value={value}
      title={name}
      aria-haspopup={hasMenu ? 'menu' : undefined}
      data-folder-drop={visible ? id : undefined}
      data-folder-value={visible ? value : undefined}
      data-drop-ready={canMoveHere || undefined}
      data-drop-over={canMoveHere && isOver || undefined}
    >
      {children}
    </SidebarMenuButton>
  );
}
