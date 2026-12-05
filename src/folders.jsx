import { useEffect, useState } from 'react';
import {
  Button, Input, Modal, Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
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

function FolderBranches({ parentId, depth, childrenByParent, collapsed, onToggle, visible = true }) {
  return (
    (childrenByParent.get(parentId) ?? []).map((folder) => {
      const hasChildren = childrenByParent.has(folder.id);
      const expanded = !collapsed.has(folder.id);
      return (
        <SidebarMenuItem
          key={folder.id}
          className="folder-branch"
          style={{ '--folder-depth': Math.min(depth, 6) }}
          collapsible={hasChildren}
          open={expanded}
          onOpenChange={(expanded) => onToggle(folder.id, expanded)}
        >
          <FolderDropRow value={folder.id} name={folder.name} visible={visible}>
            <Icon name="folder" /><span>{folder.name}</span>
          </FolderDropRow>
          {hasChildren && (
            <SidebarMenuSub className="folder-children">
              <FolderBranches parentId={folder.id} depth={depth + 1} childrenByParent={childrenByParent} collapsed={collapsed} onToggle={onToggle} visible={visible && expanded} />
            </SidebarMenuSub>
          )}
        </SidebarMenuItem>
      );
    })
  );
}

export function FolderSidebar({ foldersById, filter, loading, onSelect, onAdd }) {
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

  return (
    <Sidebar aria-label="フォルダーツリー" className="folder-sidebar" value={filter} onValueChange={onSelect}>
      <SidebarHeader className="folder-sidebar-header">
        <h2>フォルダー</h2>
        <Button size="sm" icon={<Icon name="plus" />} aria-label="フォルダーを作成" onClick={() => {
          if (isMobile) setOpenMobile(false);
          onAdd();
        }} title="フォルダーを作成" disabled={loading} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="folder-tree">
              <SidebarMenuItem><SidebarMenuButton value="all"><Icon name="stack" /><span>すべてのリンク</span></SidebarMenuButton></SidebarMenuItem>
              <SidebarMenuItem><FolderDropRow value="unfiled" name="フォルダーなし"><Icon name="link" /><span>フォルダーなし</span></FolderDropRow></SidebarMenuItem>
              <FolderBranches parentId={null} depth={0} childrenByParent={childrenByParent} collapsed={collapsed} onToggle={toggleFolder} />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export function FolderActions({ folder, editing, onAddChild, onEdit, onDelete }) {
  return (
    <div className="folder-actions">
      <Button icon={<Icon name="folderPlus" />} aria-label="子フォルダーを作成" title="子フォルダーを作成" onClick={() => onAddChild(folder)} />
      {editing && (
        <>
          <Button icon={<Icon name="edit" />} aria-label={`${folder.name}の名前を変更`} title="フォルダー名を変更" onClick={() => onEdit(folder)} />
          <Button icon={<Icon name="trash" />} aria-label={`${folder.name}フォルダーを削除`} title="フォルダーを削除" onClick={() => onDelete(folder)} />
        </>
      )}
    </div>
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
