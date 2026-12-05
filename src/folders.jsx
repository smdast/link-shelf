import { useEffect, useState } from 'react';
import {
  Button, ContextMenu, Input, Modal, Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, useSidebar,
} from 'glisse';
import { Icon } from './icons.jsx';
import { saveFolder } from './links.js';
import { FolderDropRow } from './drag-links.jsx';

function folderTrail(id, foldersById) {
  const ancestors = new Map();
  let folder = foldersById.get(id);
  while (folder && !ancestors.has(folder.id)) {
    ancestors.set(folder.id, folder.name);
    folder = foldersById.get(folder.parent_id);
  }
  return ancestors;
}

export function folderPath(id, foldersById) {
  return [...folderTrail(id, foldersById).values()].reverse().join(' / ');
}

function FolderBranches({ parentId, depth, childrenByParent, collapsed, onToggle, folderMenu, visible = true }) {
  return (childrenByParent.get(parentId) ?? []).map((folder) => {
    const hasChildren = childrenByParent.has(folder.id);
    const expanded = !collapsed.has(folder.id);
    return (
      <SidebarMenuItem
        key={folder.id}
        className="folder-branch"
        style={{ '--folder-depth': Math.min(depth, 6) }}
        collapsible={hasChildren}
        open={expanded}
        onOpenChange={(open) => onToggle(folder.id, open)}
      >
        <ContextMenu className="folder-row-menu" aria-label={`${folder.name}のフォルダー操作`} items={folderMenu(folder)}>
          <FolderDropRow value={folder.id} name={folder.name} visible={visible} hasMenu onExpand={hasChildren && !expanded ? () => onToggle(folder.id, true) : undefined}>
            <Icon name="folder" /><span>{folder.name}</span>
          </FolderDropRow>
        </ContextMenu>
        {hasChildren && (
          <SidebarMenuSub className="folder-children">
            <FolderBranches parentId={folder.id} depth={depth + 1} childrenByParent={childrenByParent} collapsed={collapsed} onToggle={onToggle} folderMenu={folderMenu} visible={visible && expanded} />
          </SidebarMenuSub>
        )}
      </SidebarMenuItem>
    );
  });
}

export function FolderSidebar({ foldersById, filter, userId, loading, loadError, onRetry, onSelect, onAdd, onEdit, onDelete }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [collapsed, setCollapsed] = useState(() => new Set());
  const childrenByParent = new Map();
  for (const folder of foldersById.values()) {
    const parent = foldersById.has(folder.parent_id) ? folder.parent_id : null;
    if (!childrenByParent.has(parent)) childrenByParent.set(parent, []);
    childrenByParent.get(parent).push(folder);
  }

  useEffect(() => {
    const trail = folderTrail(filter, foldersById);
    trail.delete(filter);
    setCollapsed((current) => {
      const remaining = new Set([...current].filter((id) => foldersById.has(id) && !trail.has(id)));
      return remaining.size === current.size ? current : remaining;
    });
  }, [filter, foldersById]);

  function toggleFolder(id, expanded) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (expanded) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function fromSidebar(action) {
    if (isMobile) setOpenMobile(false);
    action();
  }

  function folderMenu(folder) {
    const items = [{ label: '子フォルダーを作成', icon: <Icon name="folderPlus" />, onSelect: () => fromSidebar(() => onAdd(folder.id)) }];
    if (folder.owner_id === userId) {
      items.push(
        { label: 'フォルダー名を変更', icon: <Icon name="edit" />, onSelect: () => fromSidebar(() => onEdit(folder)) },
        { label: 'フォルダーを削除', icon: <Icon name="trash" />, destructive: true, onSelect: () => fromSidebar(() => onDelete(folder)) },
      );
    }
    return items;
  }

  return (
    <Sidebar aria-label="フォルダーツリー" className="folder-sidebar" value={filter} onValueChange={onSelect}>
      <SidebarHeader className="folder-sidebar-header">
        <h2>フォルダー</h2>
        <Button size="sm" icon={<Icon name="plus" />} aria-label="フォルダーを作成" onClick={() => fromSidebar(() => onAdd(null))} title="フォルダーを作成" disabled={loading} />
      </SidebarHeader>
      <SidebarContent className="folder-scroll">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="folder-tree">
              <SidebarMenuItem><SidebarMenuButton value="all"><Icon name="stack" /><span>すべてのリンク</span></SidebarMenuButton></SidebarMenuItem>
              <SidebarMenuItem><FolderDropRow value="unfiled" name="フォルダーなし"><Icon name="link" /><span>フォルダーなし</span></FolderDropRow></SidebarMenuItem>
              <FolderBranches parentId={null} depth={0} childrenByParent={childrenByParent} collapsed={collapsed} onToggle={toggleFolder} folderMenu={folderMenu} />
            </SidebarMenu>
            {loadError && <div className="folder-error"><p role="alert">フォルダーを読み込めませんでした。</p><Button size="sm" onClick={onRetry}>再読み込み</Button></div>}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export function FolderEditor({ folder, parentPath, onClose, onSaved }) {
  const [name, setName] = useState(folder.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) return setError('フォルダー名を入力してください。');

    setError('');
    setSaving(true);
    try {
      onSaved(await saveFolder(folder, trimmed));
    } catch (error) {
      setError(error.code === '23505' ? '同じ名前のフォルダーがすでにあります。' : 'フォルダーを保存できませんでした。再度お試しください。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={folder.id ? 'フォルダー名を変更' : folder.parent_id ? '子フォルダーを作成' : 'フォルダーを作成'}
      closeButton={false}
      dismissible={!saving}
      onOpenChange={(open) => { if (!open && !saving) onClose(); }}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>キャンセル</Button>
          <Button type="submit" form="folder-editor" variant="filled" loading={saving}>保存する</Button>
        </>
      )}
    >
      <form id="folder-editor" className="link-form" onSubmit={submit}>
        {parentPath && <p className="form-note">作成先 {parentPath}</p>}
        <label htmlFor="folder-name">フォルダー名</label>
        <Input id="folder-name" value={name} onValueChange={setName} maxLength={60} autoFocus required disabled={saving} />
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
