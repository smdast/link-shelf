import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button, Dialog, Glass, Input, Menu, Modal, SearchField, SidebarInset,
  SidebarProvider, SidebarTrigger, Toolbar,
} from 'glisse';
import { FolderActions, FolderEditor, FolderSidebar, folderPath } from './folders.jsx';
import { LinkAnchor, LinkDragContext } from './drag-links.jsx';
import { Icon } from './icons.jsx';
import { database, deleteFolder, deleteLink, fetchLinkMetadata, imageUrl, listFolders, listLinks, saveLink, webUrl } from './links.js';
import './style.css';

const columnChoices = ['auto', '1', '2', '3', '4', '5', '6'];
const columnStorageKey = 'link-shelf-columns';

function readColumns() {
  try {
    const saved = localStorage.getItem(columnStorageKey);
    return columnChoices.includes(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

function SiteMark({ url }) {
  const [failed, setFailed] = useState(false);
  const src = imageUrl(url);
  return (
    <span className="site-mark" aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" width="24" height="24" draggable={false} decoding="async" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : <Icon name="link" />}
    </span>
  );
}

function LinkCard({ link, folderName, mine, editing, busy, onEdit, onDelete }) {
  const url = webUrl(link.url);
  return (
    <li>
      <Glass className="link-card">
        <LinkAnchor link={link} url={url?.href} movable={mine && !busy}>
          <div className="link-summary">
            <SiteMark key={link.icon_url} url={link.icon_url} />
            <span className="link-text">
              <strong>{link.title}</strong>
              <span>{url?.hostname ?? '無効なリンク'}</span>
            </span>
            {url && <span className="open-icon"><Icon name="open" size={17} /></span>}
          </div>
          {(link.description || folderName) && (
            <div className="link-details">
              {link.description && <p className="link-description">{link.description}</p>}
              {folderName && <p className="link-folder"><Icon name="folder" size={15} />{folderName}</p>}
            </div>
          )}
        </LinkAnchor>
        {mine && editing && (
          <div className="card-actions">
            <Button size="sm" icon={<Icon name="edit" />} aria-label={`${link.title}を編集`} title="リンクを編集" onClick={() => onEdit(link)} disabled={busy} />
            <Button size="sm" icon={<Icon name="trash" />} aria-label={`${link.title}を削除`} title="リンクを削除" onClick={() => onDelete(link)} disabled={busy} />
          </div>
        )}
      </Glass>
    </li>
  );
}

function LinkEditor({ link, folderName, onClose, onSaved }) {
  const [address, setAddress] = useState(link.url ?? '');
  const [manualTitle, setManualTitle] = useState(null);
  const [manualIcon, setManualIcon] = useState(null);
  const [description, setDescription] = useState(link.description ?? '');
  const [metadata, setMetadata] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const normalized = webUrl(address.trim());
  const previousUrl = link.url ?? '';
  const unchanged = address.trim() === previousUrl || normalized?.href === previousUrl;
  const hostname = normalized?.hostname ?? '';
  const lookupUrl = !unchanged && normalized && /^https?:\/\//i.test(address.trim())
    && (hostname.includes('.') || hostname.startsWith('[')) ? normalized.href.split('#')[0] : '';
  const currentMetadata = metadata?.url === lookupUrl ? metadata : null;
  const lookingUp = Boolean(lookupUrl && !currentMetadata);
  const waitingForMetadata = lookingUp && (manualTitle === null || manualIcon === null);
  const title = manualTitle ?? (unchanged ? link.title ?? '' : currentMetadata?.title || hostname.slice(0, 80));
  const icon = manualIcon ?? (unchanged ? link.icon_url ?? '' : currentMetadata?.icon ?? '');

  useEffect(() => {
    if (!lookupUrl) return;
    const controller = new AbortController();
    let stale = false;
    let timeout;
    const debounce = window.setTimeout(async () => {
      timeout = window.setTimeout(() => controller.abort(), 7000);
      try {
        const result = await fetchLinkMetadata(lookupUrl, controller.signal);
        if (!stale) setMetadata({ ...result, url: lookupUrl });
      } catch {
        if (!stale) setMetadata({ url: lookupUrl });
      } finally {
        window.clearTimeout(timeout);
      }
    }, 550);
    return () => {
      stale = true;
      window.clearTimeout(debounce);
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [lookupUrl]);

  async function submit(event) {
    event.preventDefault();
    if (saving || waitingForMetadata) return;
    setError('');
    const cleanTitle = title.trim();
    const url = normalized;
    if (!cleanTitle) return setError('サイト名を入力してください。');
    if (!url || url.href.length > 2048) {
      return setError('https:// または http:// から始まる有効な URL を入力してください。');
    }
    const iconUrl = imageUrl(icon.trim());
    if (icon.trim() && !iconUrl) return setError('アイコンには https:// から始まる画像 URL を入力してください。');

    setSaving(true);
    try {
      onSaved(await saveLink(link.id, {
        title: cleanTitle,
        url: url.href,
        icon_url: iconUrl,
        description: description.trim() || null,
        ...(link.id == null ? { folder_id: link.folder_id ?? null } : {}),
      }));
    } catch {
      setError('保存できませんでした。時間をおいて再度お試しください。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => { if (!open && !saving) onClose(); }}
      title={link.id == null ? 'リンクを追加' : 'リンクを編集'}
      closeButton={false}
      dismissible={!saving}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>キャンセル</Button>
          <Button variant="filled" type="submit" form="link-editor" loading={saving} disabled={waitingForMetadata}>保存する</Button>
        </>
      )}
    >
      <form id="link-editor" className="link-form" onSubmit={submit}>
        <label htmlFor="link-url">URL</label>
        <Input id="link-url" type="url" value={address} onValueChange={setAddress} maxLength={2048} required autoFocus={link.id == null} disabled={saving} placeholder="https://example.com" autoCapitalize="none" spellCheck={false} aria-describedby="metadata-status" />
        <p id="metadata-status" className="form-note metadata-status" role="status">
          {lookingUp ? 'タイトルとアイコンを取得中…' : currentMetadata && !currentMetadata.title ? 'タイトルを取得できなかったため、ドメイン名を表示しています。' : null}
        </p>
        <label htmlFor="link-title">サイト名</label>
        <Input id="link-title" value={title} onValueChange={setManualTitle} maxLength={80} required autoFocus={link.id != null} disabled={saving} placeholder="サイト名を入力" />
        <label htmlFor="link-icon">アイコン画像のURL（任意）</label>
        <div className="icon-input">
          <Input id="link-icon" type="url" value={icon} onValueChange={setManualIcon} maxLength={2048} disabled={saving} placeholder="https://example.com/icon.png" autoCapitalize="none" spellCheck={false} clearable />
          <SiteMark key={icon} url={icon} />
        </div>
        <label htmlFor="link-description">説明文（任意）</label>
        <textarea id="link-description" rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} disabled={saving} />
        {link.id == null && folderName && <p className="form-note">登録先　{folderName}</p>}
        {link.id == null && <p className="form-note">投稿は誰でも見られます。編集・削除には投稿時と同じブラウザが必要です。</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

function ShelfToolbar({ search, editing, columns, disabled, onSearch, onToggleEditing, onColumnsChange, onAdd }) {
  const editLabel = editing ? '編集を終了' : '編集';
  return (
    <Toolbar
      className="shelf-toolbar"
      aria-label="リンク操作"
      items={[
        <SidebarTrigger size="lg" aria-label="フォルダーツリーを開閉" title="フォルダーツリーを開閉" />,
        <SearchField aria-label="リンクを検索" title="サイト名・説明文・URLで検索" size="lg" value={search} onValueChange={onSearch} maxLength={120} placeholder="リンクを検索" />,
        <Menu
          aria-label="一行に表示するリンク数"
          title="一行に表示するリンク数（画面幅に合わせて調整）"
          icon={<Icon name="layout" />}
          items={columnChoices.map((choice) => ({
            label: choice === 'auto' ? '自動' : `${choice}列`,
            icon: choice === columns ? <Icon name="check" /> : undefined,
            onSelect: () => onColumnsChange(choice),
          }))}
        />,
        <Button size="lg" icon={<Icon name="edit" />} aria-label={editLabel} title={editLabel} aria-pressed={editing} onClick={onToggleEditing} />,
        <Button size="lg" variant="filled" icon={<Icon name="plus" />} aria-label="リンクを追加" title="リンクを追加" onClick={onAdd} disabled={disabled} />,
      ]}
    />
  );
}

function App() {
  const [userId, setUserId] = useState(null);
  const [folders, setFolders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [foldersLoading, setFoldersLoading] = useState(Boolean(database));
  const [foldersError, setFoldersError] = useState(false);
  const [folderEditor, setFolderEditor] = useState(null);
  const [links, setLinks] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(Boolean(database));
  const [loadError, setLoadError] = useState(false);
  const [editor, setEditor] = useState(null);
  const [editing, setEditing] = useState(false);
  const [columns, setColumns] = useState(readColumns);
  const [removing, setRemoving] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [moving, setMoving] = useState(false);
  const [status, setStatus] = useState('');
  const [deleteError, setDeleteError] = useState(false);
  const linkRequest = useRef(null);

  const foldersById = useMemo(() => new Map([...folders].sort((a, b) => a.name.localeCompare(b.name, 'ja')).map((folder) => [folder.id, folder])), [folders]);
  const selectedFolder = foldersById.get(filter);
  const ownFolderSelected = Boolean(selectedFolder && selectedFolder.owner_id === userId);
  const searchTerm = search.trim();

  async function loadFolderList(signal) {
    setFoldersLoading(true);
    setFoldersError(false);
    try {
      const result = await listFolders(signal);
      if (!signal?.aborted) setFolders(result);
    } catch {
      if (!signal?.aborted) setFoldersError(true);
    } finally {
      if (!signal?.aborted) setFoldersLoading(false);
    }
  }

  useEffect(() => {
    if (!database) return;
    const { data: { subscription } } = database.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    const controller = new AbortController();
    loadFolderList(controller.signal);
    return () => {
      subscription.unsubscribe();
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!database) return;
    const timeout = window.setTimeout(() => loadPage(filter, searchTerm, null), searchTerm ? 240 : 0);
    return () => {
      window.clearTimeout(timeout);
      linkRequest.current?.abort();
    };
  }, [filter, searchTerm, refreshCount]);

  async function loadPage(folder, term, before) {
    linkRequest.current?.abort();
    const controller = new AbortController();
    linkRequest.current = controller;
    setLoading(true);
    setLoadError(false);
    try {
      const { links: page, next } = await listLinks(folder, term, before, controller.signal);
      if (controller.signal.aborted) return;
      setLinks((current) => before == null ? page : [...current, ...page]);
      setCursor(next);
    } catch {
      if (!controller.signal.aborted) setLoadError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function resetResults() {
    linkRequest.current?.abort();
    setLinks([]);
    setCursor(null);
    setLoadError(false);
    setLoading(true);
  }

  function changeFilter(next) {
    if (next === filter) return;
    resetResults();
    setFilter(next);
  }

  function changeSearch(next) {
    setSearch(next);
    if (next.trim() !== searchTerm) resetResults();
  }

  function changeColumns(next) {
    setColumns(next);
    try {
      localStorage.setItem(columnStorageKey, next);
    } catch {
      // Keep the in-memory choice when the browser blocks storage.
    }
  }

  function didSave(link) {
    const isNew = editor.id == null;
    const destination = link.folder_id ?? 'unfiled';
    if (searchTerm) {
      resetResults();
      loadPage(filter, searchTerm, null);
    } else if (filter === 'all' || filter === destination) {
      setLinks((current) => isNew ? [link, ...current] : current.map((item) => item.id === link.id ? link : item));
    } else if (isNew) {
      changeFilter(destination);
    } else {
      setLinks((current) => current.filter((item) => item.id !== link.id));
    }
    setStatus(isNew ? 'リンクを追加しました。' : 'リンクを更新しました。');
    setEditor(null);
  }

  async function moveLink(link, folderId) {
    if (moving || link.owner_id !== userId || link.folder_id === folderId) return;
    const destination = folderId ? folderPath(folderId, foldersById) : 'フォルダーなし';
    if (!destination) return;

    setMoving(true);
    setStatus('リンクを移動中です…');
    try {
      await saveLink(link.id, { folder_id: folderId });
      resetResults();
      setRefreshCount((count) => count + 1);
      setStatus(`「${link.title}」を「${destination}」に移動しました。`);
    } catch {
      setStatus('リンクを移動できませんでした。再度お試しください。');
    } finally {
      setMoving(false);
    }
  }

  function didSaveFolder(folder) {
    const added = !folderEditor.id;
    setFolders((current) => added ? [...current, folder] : current.map((item) => item.id === folder.id ? folder : item));
    changeFilter(folder.id);
    setStatus(added ? 'フォルダーを作成しました。' : 'フォルダー名を変更しました。');
    setFolderEditor(null);
  }

  function openDelete(kind, item) {
    setDeleteError(false);
    setRemoving({ kind, item });
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      const { kind, item } = removing;
      if (kind === 'folder') {
        await deleteFolder(item.id);
        setFolders((current) => current.filter((folder) => folder.id !== item.id).map((folder) => (
          folder.parent_id === item.id ? { ...folder, parent_id: null } : folder
        )));
        changeFilter('all');
        setStatus('フォルダーを削除しました。リンクは「フォルダーなし」に移動しました。');
      } else {
        await deleteLink(item.id);
        setLinks((current) => current.filter((link) => link.id !== item.id));
        setStatus('リンクを削除しました。');
      }
      setRemoving(null);
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="backdrop" data-glisse-backdrop aria-hidden="true" />
      <SidebarProvider className="shelf-layout" shortcut={false}>
        <LinkDragContext onMove={moveLink}>
          {database && <FolderSidebar foldersById={foldersById} filter={filter} loading={foldersLoading} onSelect={changeFilter} onAdd={() => setFolderEditor({})} />}
          <SidebarInset>
            <section className="shelf" aria-labelledby="shelf-title" aria-busy={loading}>
              <header className="shelf-header">
                <h1 id="shelf-title">{selectedFolder?.name ?? (filter === 'unfiled' ? 'フォルダーなし' : '共有リンク')}</h1>
                {ownFolderSelected && <FolderActions folder={selectedFolder} editing={editing} onAddChild={(folder) => setFolderEditor({ parent_id: folder.id })} onEdit={setFolderEditor} onDelete={(folder) => openDelete('folder', folder)} />}
              </header>
              {database && (
                <ShelfToolbar
                  search={search}
                  editing={editing}
                  columns={columns}
                  disabled={(loading || loadError) && links.length === 0}
                  onSearch={changeSearch}
                  onToggleEditing={() => setEditing((active) => !active)}
                  onColumnsChange={changeColumns}
                  onAdd={() => setEditor({ folder_id: selectedFolder?.id ?? null })}
                />
              )}
              {foldersError && <div className="folder-error"><p role="alert">フォルダーを読み込めませんでした。</p><Button size="sm" onClick={() => loadFolderList()}>再読み込み</Button></div>}
              <p className="feedback" role="status">{status}</p>

              {links.length > 0 && (
                <ul className="link-grid" data-fixed-columns={columns !== 'auto' || undefined} style={columns === 'auto' ? undefined : { '--links-per-row': columns }}>
                  {links.map((link) => (
                    <LinkCard key={link.id} link={link} folderName={folderPath(link.folder_id, foldersById)} mine={userId === link.owner_id} editing={editing} busy={moving} onEdit={setEditor} onDelete={(item) => openDelete('link', item)} />
                  ))}
                </ul>
              )}

              {(!database || (links.length === 0 && !loadError)) && (
                <Glass className="empty-state">
                  <span className="empty-icon"><Icon name="link" size={27} /></span>
                  <h3>{!database ? '接続設定が必要です' : loading ? 'リンクを読み込み中…' : searchTerm ? '検索に一致するリンクがありません' : 'まだリンクはありません'}</h3>
                  <p>{!database ? 'Supabase の接続後にリンクを共有できます。' : !loading && !searchTerm ? '「リンクを追加」から最初のサイトを登録できます。' : null}</p>
                </Glass>
              )}

              {loadError && (
                <div className="load-message">
                  <p role="alert">リンクを読み込めませんでした。</p>
                  <Button onClick={() => loadPage(filter, searchTerm, cursor)}>再読み込み</Button>
                </div>
              )}
              {cursor != null && !loadError && (
                <div className="more-links"><Button loading={loading} onClick={() => loadPage(filter, searchTerm, cursor)}>もっと見る</Button></div>
              )}
            </section>
          </SidebarInset>
        </LinkDragContext>
      </SidebarProvider>

      {editor && <LinkEditor link={editor} folderName={folderPath(editor.folder_id, foldersById)} onClose={() => setEditor(null)} onSaved={didSave} />}
      {folderEditor && <FolderEditor folder={folderEditor} parentPath={!folderEditor.id && folderPath(folderEditor.parent_id, foldersById)} onClose={() => setFolderEditor(null)} onSaved={didSaveFolder} />}
      {removing && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open && !deleting) setRemoving(null); }}
          dismissible={!deleting}
          title={removing.kind === 'folder' ? 'このフォルダーを削除しますか？' : 'このリンクを削除しますか？'}
          description={deleteError ? '削除できませんでした。時間をおいて再度お試しください。' : removing.kind === 'folder' ? `「${removing.item.name}」の中のリンクは「フォルダーなし」に移動します。子フォルダーがある場合は最上位に移動します。` : `「${removing.item.title}」が共有リンク一覧から消えます。`}
          actions={(
            <>
              <Button onClick={() => setRemoving(null)} disabled={deleting}>キャンセル</Button>
              <Button destructive loading={deleting} onClick={confirmDelete}>削除する</Button>
            </>
          )}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
