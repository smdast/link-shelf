import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Dialog, Glass, Input, Modal } from 'glisse';
import { Icon } from './icons.jsx';
import { database, deleteLink, listLinks, saveLink, webUrl } from './links.js';
import './style.css';

function LinkCard({ link, mine, onEdit, onDelete }) {
  const url = webUrl(link.url);
  return (
    <li>
      <Glass className="link-card">
        {url ? (
          <a className="link-target" href={url.href} rel="noreferrer" aria-label={`${link.title}を開く`}>
            <span className="site-mark"><Icon name="link" /></span>
            <span className="link-text">
              <strong>{link.title}</strong>
              <span>{url.hostname}</span>
            </span>
            <span className="open-icon"><Icon name="open" size={17} /></span>
          </a>
        ) : <div className="invalid-link">{link.title}<span>無効なリンク</span></div>}
        {mine && (
          <div className="card-actions">
            <Button size="sm" icon={<Icon name="edit" />} aria-label={`${link.title}を編集`} onClick={() => onEdit(link)} />
            <Button size="sm" icon={<Icon name="trash" />} aria-label={`${link.title}を削除`} onClick={() => onDelete(link)} />
          </div>
        )}
      </Glass>
    </li>
  );
}

function LinkEditor({ link, onClose, onSaved }) {
  const [title, setTitle] = useState(link.title ?? '');
  const [address, setAddress] = useState(link.url ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    const cleanTitle = title.trim();
    const url = webUrl(address.trim());
    if (!cleanTitle) return setError('サイト名を入力してください。');
    if (!url || url.href.length > 2048) {
      return setError('https:// または http:// から始まる有効な URL を入力してください。');
    }

    setSaving(true);
    try {
      onSaved(await saveLink(link.id, { title: cleanTitle, url: url.href }));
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
          <Button variant="filled" type="submit" form="link-editor" loading={saving}>保存する</Button>
        </>
      )}
    >
      <form id="link-editor" className="link-form" onSubmit={submit}>
        <label htmlFor="link-title">サイト名</label>
        <Input id="link-title" value={title} onValueChange={setTitle} maxLength={80} required autoFocus disabled={saving} placeholder="例　国立国会図書館" />
        <label htmlFor="link-url">URL</label>
        <Input id="link-url" type="url" value={address} onValueChange={setAddress} maxLength={2048} required disabled={saving} placeholder="https://example.com" autoCapitalize="none" spellCheck={false} />
        {link.id == null && <p className="form-note">投稿は誰でも見られます。編集・削除には投稿時と同じブラウザが必要です。</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

function App() {
  const [userId, setUserId] = useState(null);
  const [links, setLinks] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(Boolean(database));
  const [loadError, setLoadError] = useState(false);
  const [editor, setEditor] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState('');
  const [deleteError, setDeleteError] = useState(false);

  useEffect(() => {
    if (!database) return;
    const { data: { subscription } } = database.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    const controller = new AbortController();
    listLinks(null, controller.signal).then(({ links, next }) => {
      if (controller.signal.aborted) return;
      setLinks(links);
      setCursor(next);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => {
      subscription.unsubscribe();
      controller.abort();
    };
  }, []);

  async function loadPage(before) {
    setLoading(true);
    setLoadError(false);
    try {
      const { links: page, next } = await listLinks(before);
      setLinks((current) => before == null ? page : [...current, ...page]);
      setCursor(next);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function didSave(link) {
    const isNew = editor.id == null;
    setLinks((current) => isNew ? [link, ...current] : current.map((item) => item.id === link.id ? link : item));
    setStatus(isNew ? 'リンクを追加しました。' : 'リンクを更新しました。');
    setEditor(null);
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteLink(removing.id);
      setLinks((current) => current.filter((link) => link.id !== removing.id));
      setRemoving(null);
      setStatus('リンクを削除しました。');
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="backdrop" data-glisse-backdrop aria-hidden="true" />
      <header className="hero">
        <div className="hero-content">
          <div className="brand-mark"><Icon name="link" size={36} /></div>
          <h1>みんなのリンク棚</h1>
          <p>見つけたサイトを、みんなで共有。</p>
        </div>
        <div className="hero-art" aria-hidden="true"><span /><span /><span /></div>
      </header>

      <section className="shelf" aria-labelledby="shelf-title" aria-busy={loading}>
        <header className="shelf-header">
          <h2 id="shelf-title"><Icon name="stack" size={23} />共有リンク</h2>
          <Button variant="filled" size="lg" icon={<Icon name="plus" />} onClick={() => setEditor({})} disabled={!database || (loading && links.length === 0) || (loadError && links.length === 0)}>リンクを追加</Button>
        </header>
        <p className="feedback" role="status">{status}</p>

        {links.length > 0 && (
          <ul className="link-grid">
            {links.map((link) => (
              <LinkCard key={link.id} link={link} mine={userId === link.owner_id} onEdit={setEditor} onDelete={(item) => {
                setDeleteError(false);
                setRemoving(item);
              }} />
            ))}
          </ul>
        )}

        {(!database || (links.length === 0 && !loadError)) && (
          <Glass className="empty-state">
            <span className="empty-icon"><Icon name="link" size={27} /></span>
            <h3>{!database ? '接続設定が必要です' : loading ? 'リンクを読み込み中…' : 'まだリンクはありません'}</h3>
            <p>{!database ? 'Supabase の接続後にリンクを共有できます。' : !loading ? '「リンクを追加」から最初のサイトを登録できます。' : null}</p>
          </Glass>
        )}

        {loadError && (
          <div className="load-message">
            <p role="alert">リンクを読み込めませんでした。</p>
            <Button onClick={() => loadPage(cursor)}>再読み込み</Button>
          </div>
        )}
        {cursor != null && !loadError && (
          <div className="more-links"><Button loading={loading} onClick={() => loadPage(cursor)}>もっと見る</Button></div>
        )}
      </section>

      {editor && <LinkEditor link={editor} onClose={() => setEditor(null)} onSaved={didSave} />}
      {removing && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open && !deleting) setRemoving(null); }}
          dismissible={!deleting}
          title="このリンクを削除しますか？"
          description={deleteError ? '削除できませんでした。時間をおいて再度お試しください。' : `「${removing.title}」が共有リンク一覧から消えます。`}
          actions={(
            <>
              <Button onClick={() => setRemoving(null)} disabled={deleting}>キャンセル</Button>
              <Button destructive loading={deleting} onClick={confirmDelete}>削除する</Button>
            </>
          )}
        />
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
