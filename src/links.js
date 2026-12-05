import { createClient } from '@supabase/supabase-js';

const projectUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const database = projectUrl && publishableKey
  ? createClient(projectUrl, publishableKey)
  : null;

const linkFields = 'id,title,url,icon_url,description,folder_id,owner_id';
const folderFields = 'id,name,parent_id,owner_id';
const pageSize = 24;

export function webUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function imageUrl(value) {
  const url = webUrl(value);
  return url?.protocol === 'https:' && url.href.length <= 2048 ? url.href : null;
}

export async function fetchLinkMetadata(href, signal) {
  const endpoint = new URL('https://api.microlink.io/');
  endpoint.searchParams.set('url', href);
  const response = await fetch(endpoint, { signal, referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Metadata request failed');

  const { status, data } = await response.json();
  if (status !== 'success' || !data) throw new Error('Metadata unavailable');

  const cleanTitle = typeof data.title === 'string' ? data.title.replace(/\s+/g, ' ').trim() : '';
  return {
    title: [...cleanTitle].slice(0, 80).join(''),
    icon: imageUrl(data.favicon?.url) ?? imageUrl(data.logo?.url) ?? '',
  };
}

export async function listLinks(folder, term, before, signal) {
  const unfiled = folder === 'unfiled';
  const folderId = folder === 'all' || unfiled ? null : folder;
  const table = term ? database.rpc('search_links', { search_term: term, in_folder: folderId, only_unfiled: unfiled }) : database.from('links');
  let query = table.select(linkFields).order('id', { ascending: false }).limit(pageSize + 1);
  if (!term && unfiled) query = query.is('folder_id', null);
  if (!term && folderId) query = query.eq('folder_id', folderId);
  if (before != null) query = query.lt('id', before);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  const links = data.slice(0, pageSize);
  return { links, next: data.length > pageSize ? links.at(-1).id : null };
}

export async function listFolders(signal) {
  const folders = [];
  const batchSize = 100;
  let lastId;
  do {
    let query = database.from('folders').select(folderFields).order('id').limit(batchSize);
    if (lastId) query = query.gt('id', lastId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    folders.push(...data);
    lastId = data.length === batchSize ? data.at(-1).id : null;
  } while (lastId);
  return folders;
}

async function saveRecord(tableName, columns, id, fields) {
  if (id == null) {
    const { data, error } = await database.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      const result = await database.auth.signInAnonymously();
      if (result.error) throw result.error;
    }
  }

  const table = database.from(tableName);
  const operation = id == null ? table.insert(fields) : table.update(fields).eq('id', id);
  const { data, error } = await operation.select(columns).single();
  if (error) throw error;
  return data;
}

async function deleteRecord(tableName, id) {
  const { error } = await database.from(tableName).delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export const saveLink = (id, fields) => saveRecord('links', linkFields, id, fields);
export function saveFolder(folder, name) {
  const fields = folder.id ? { name } : { name, parent_id: folder.parent_id ?? null };
  return saveRecord('folders', folderFields, folder.id, fields);
}
export const deleteLink = (id) => deleteRecord('links', id);
export const deleteFolder = (id) => deleteRecord('folders', id);
