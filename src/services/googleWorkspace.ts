/**
 * Micro Crop Science - Google Workspace API Service (Google Drive & Gmail)
 * Uses client-side OAuth access tokens directly against Google APIs.
 */

import { clearAccessTokenOnUnauthorized } from './googleAuth';

export class WorkspaceAuthError extends Error {
  public status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  parents?: string[];
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  labelIds: string[];
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
}

async function workspaceFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    clearAccessTokenOnUnauthorized();
    throw new WorkspaceAuthError('Google session expired. Please sign in again.', 401);
  }

  if (!res.ok) {
    let errText = `Google API Error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        errText = errJson.error.message;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(errText);
  }

  return res;
}

// ==========================================
// GOOGLE DRIVE API v3
// ==========================================

export async function listDriveFiles(
  accessToken: string,
  searchQuery = '',
  pageSize = 25
): Promise<DriveFileItem[]> {
  const clauses = ['trashed = false'];
  if (searchQuery.trim()) {
    const escaped = searchQuery.trim().replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(pageSize),
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink,parents)',
  });

  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function ensureErpDriveFolder(accessToken: string): Promise<string> {
  const folderName = 'Micro Crop Science ERP';
  const params = new URLSearchParams({
    q: `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: 'files(id,name)',
    pageSize: '1',
  });

  const searchRes = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  const searchJson = await searchRes.json();
  if (Array.isArray(searchJson.files) && searchJson.files.length > 0) {
    return searchJson.files[0].id as string;
  }

  const createRes = await workspaceFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  const created = await createRes.json();
  return created.id as string;
}

export async function uploadFileToDrive(
  accessToken: string,
  fileName: string,
  mimeType: string,
  content: Blob | string,
  folderId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType,
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `mcs_drive_boundary_${Date.now()}`;
  const contentBlob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const contentBuffer = await contentBlob.arrayBuffer();

  const encoder = new TextEncoder();
  const part1 = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const part2 = new Uint8Array(contentBuffer);
  const part3 = encoder.encode(`\r\n--${boundary}--`);

  const multipartBody = new Blob([part1, part2, part3], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await workspaceFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink',
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileText(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return await res.text();
}

export async function downloadDriveFileBlob(
  accessToken: string,
  fileId: string
): Promise<Blob> {
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return await res.blob();
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ==========================================
// GMAIL API v1
// ==========================================

function decodeBase64Url(base64Url: string): string {
  try {
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBytesBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function encodeStringBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return encodeBytesBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function extractHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  headerName: string
): string {
  if (!Array.isArray(headers)) return '';
  const found = headers.find(
    (h) => h.name?.toLowerCase() === headerName.toLowerCase()
  );
  return found?.value || '';
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function extractPlainBodyFromPayload(payload?: GmailPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractPlainBodyFromPayload(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return '';
}

export async function listGmailMessages(
  accessToken: string,
  searchQuery = '',
  maxResults = 15
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });
  if (searchQuery.trim()) {
    params.set('q', searchQuery.trim());
  }

  const listRes = await workspaceFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    accessToken
  );
  const listJson = await listRes.json();
  const rawRefs: Array<{ id: string; threadId: string }> = Array.isArray(
    listJson.messages
  )
    ? listJson.messages
    : [];

  if (rawRefs.length === 0) return [];

  const details = await Promise.all(
    rawRefs.map(async (ref) => {
      try {
        const msgRes = await workspaceFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
            ref.id
          )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
          accessToken
        );
        const msg = await msgRes.json();
        const headers = msg.payload?.headers;
        return {
          id: msg.id as string,
          threadId: msg.threadId as string,
          subject: extractHeader(headers, 'Subject') || '(No Subject)',
          from: extractHeader(headers, 'From') || 'Unknown Sender',
          to: extractHeader(headers, 'To') || '',
          date: extractHeader(headers, 'Date') || '',
          snippet: msg.snippet || '',
          labelIds: Array.isArray(msg.labelIds) ? msg.labelIds : [],
        } as GmailMessageSummary;
      } catch (err) {
        if (err instanceof WorkspaceAuthError) throw err;
        return null;
      }
    })
  );

  return details.filter((m): m is GmailMessageSummary => m !== null);
}

export async function getGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const res = await workspaceFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}?format=full`,
    accessToken
  );
  const msg = await res.json();
  const headers = msg.payload?.headers;
  const bodyText =
    extractPlainBodyFromPayload(msg.payload) || msg.snippet || '';

  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: extractHeader(headers, 'Subject') || '(No Subject)',
    from: extractHeader(headers, 'From') || 'Unknown Sender',
    to: extractHeader(headers, 'To') || '',
    date: extractHeader(headers, 'Date') || '',
    snippet: msg.snippet || '',
    labelIds: Array.isArray(msg.labelIds) ? msg.labelIds : [],
    bodyText,
  };
}

export async function sendGmailMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    attachment?: {
      filename: string;
      mimeType: string;
      blob: Blob;
    };
  }
): Promise<{ id: string }> {
  const encodedSubject = `=?UTF-8?B?${encodeBytesBase64(
    new TextEncoder().encode(params.subject)
  )}?=`;

  let rawEmail = '';
  if (params.attachment) {
    const boundary = `mcs_mail_boundary_${Date.now()}`;
    const bytes = new Uint8Array(await params.attachment.blob.arrayBuffer());
    const attachmentBase64 = encodeBytesBase64(bytes);
    const wrappedBase64 = attachmentBase64.match(/.{1,76}/g)?.join('\r\n') || attachmentBase64;
    const safeFilename = params.attachment.filename.replace(/["\r\n]/g, '_');

    rawEmail = [
      `To: ${params.to}`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      params.body,
      '',
      `--${boundary}`,
      `Content-Type: ${params.attachment.mimeType}; name="${safeFilename}"`,
      `Content-Disposition: attachment; filename="${safeFilename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrappedBase64,
      '',
      `--${boundary}--`,
    ].join('\r\n');
  } else {
    rawEmail = [
      `To: ${params.to}`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      params.body,
    ].join('\r\n');
  }

  const encodedMessage = encodeStringBase64Url(rawEmail);

  const res = await workspaceFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: encodedMessage }),
    }
  );
  return await res.json();
}

export async function trashGmailMessage(
  accessToken: string,
  messageId: string
): Promise<void> {
  await workspaceFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}/trash`,
    accessToken,
    { method: 'POST' }
  );
}
