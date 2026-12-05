import { useState } from 'react';
import { Button, Input, Modal, Select } from 'glisse';
import { Icon } from './icons.jsx';
import { saveFolder } from './links.js';

export function folderOptions(folders) {
  return folders.map((folder) => ({ value: folder.id, label: folder.name }));
}

export function FolderBar({ folders, filter, selected, mine, loading, onSelect, onAdd, onEdit, onDelete }) {
  return (
    <div className="folder-bar">
      <Select
        aria-label="表示するフォルダー"
        size="lg"
        value={filter}
        onValueChange={onSelect}
        items={[{ value: 'all', label: 'すべてのリンク' }, { value: 'unfiled', label: 'フォルダーなし' }, ...folderOptions(folders)]}
      />
      {mine && (
        <div className="folder-actions">
          <Button icon={<Icon name="edit" />} aria-label={`${selected.name}の名前を変更`} onClick={() => onEdit(selected)} />
          <Button icon={<Icon name="trash" />} aria-label={`${selected.name}フォルダーを削除`} onClick={() => onDelete(selected)} />
        </div>
      )}
      <Button size="lg" icon={<Icon name="folder" />} onClick={onAdd} disabled={loading}>フォルダーを作成</Button>
    </div>
  );
}

export function FolderEditor({ folder, onClose, onSaved }) {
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
      onSaved(await saveFolder(folder.id, trimmed));
    } catch (error) {
      setError(error.code === '23505' ? '同じ名前のフォルダーがすでにあります。' : 'フォルダーを保存できませんでした。再度お試しください。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={folder.id ? 'フォルダー名を変更' : 'フォルダーを作成'}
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
        <label htmlFor="folder-name">フォルダー名</label>
        <Input id="folder-name" value={name} onValueChange={setName} maxLength={60} autoFocus required disabled={saving} />
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
