export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

export class WorkspaceAuthError extends Error {
  public status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function fetchJsonWithAuth<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401 || res.status === 403) {
    throw new WorkspaceAuthError('Session expired or missing Workspace permission.', res.status);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Workspace request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function listGmailMessages(
  accessToken: string,
  maxResults = 8,
): Promise<GmailMessageSummary[]> {
  const listData = await fetchJsonWithAuth<{
    messages?: { id: string; threadId: string }[];
  }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`,
    accessToken,
  );

  const refs = listData.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map((ref) =>
      fetchJsonWithAuth<{
        id: string;
        threadId: string;
        snippet?: string;
        payload?: { headers?: { name: string; value: string }[] };
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        accessToken,
      ),
    ),
  );

  return details.map((msg) => {
    const headers = msg.payload?.headers ?? [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
    return {
      id: msg.id,
      threadId: msg.threadId,
      subject: getHeader('Subject') || '(No subject)',
      from: getHeader('From') || 'Unknown sender',
      date: getHeader('Date') || '',
      snippet: msg.snippet || '',
    };
  });
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  accessToken: string,
  payload: { to: string; subject: string; body: string },
): Promise<{ id: string }> {
  const encodedSubject = `=?UTF-8?B?${btoa(
    String.fromCharCode(...new TextEncoder().encode(payload.subject.trim())),
  )}?=`;
  const mime = [
    `To: ${payload.to.trim()}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    payload.body.trim(),
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(mime);

  return fetchJsonWithAuth<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    },
  );
}

export async function listGoogleDocs(
  accessToken: string,
  pageSize = 12,
): Promise<GoogleDocSummary[]> {
  const query = encodeURIComponent(
    "mimeType='application/vnd.google-apps.document' and trashed=false",
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,webViewLink)');
  const data = await fetchJsonWithAuth<{ files?: GoogleDocSummary[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${query}&pageSize=${pageSize}&orderBy=modifiedTime%20desc&fields=${fields}`,
    accessToken,
  );
  return data.files ?? [];
}

export async function readGoogleDocContent(
  accessToken: string,
  documentId: string,
): Promise<{ title: string; text: string }> {
  const doc = await fetchJsonWithAuth<{
    title?: string;
    body?: {
      content?: {
        paragraph?: {
          elements?: { textRun?: { content?: string } }[];
        };
      }[];
    };
  }>(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, accessToken);

  const parts: string[] = [];
  for (const block of doc.body?.content ?? []) {
    for (const el of block.paragraph?.elements ?? []) {
      if (el.textRun?.content) {
        parts.push(el.textRun.content);
      }
    }
  }
  return {
    title: doc.title || 'Untitled Document',
    text: parts.join('').trim(),
  };
}

export async function createGoogleDocReport(
  accessToken: string,
  title: string,
  content: string,
): Promise<{ documentId: string; title: string; url: string }> {
  const created = await fetchJsonWithAuth<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    },
  );

  if (content.trim()) {
    await fetchJsonWithAuth(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: content.trim(),
              },
            },
          ],
        }),
      },
    );
  }

  return {
    documentId: created.documentId,
    title: created.title,
    url: `https://docs.google.com/document/d/${created.documentId}/edit`,
  };
}
