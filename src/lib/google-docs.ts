export interface DriveDocItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
  ownerName?: string;
}

export interface GoogleDocContent {
  documentId: string;
  title: string;
  revisionId?: string;
  endIndex: number;
  plainText: string;
}

export class WorkspaceAuthExpiredError extends Error {
  constructor(message = "La sesión de Google Docs expiró. Volvé a conectar tu cuenta.") {
    super(message);
    this.name = "WorkspaceAuthExpiredError";
  }
}

async function parseGoogleError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    return data.error?.message || `Error HTTP ${res.status}`;
  } catch {
    return `Error HTTP ${res.status}`;
  }
}

async function googleFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new WorkspaceAuthExpiredError();
  }
  if (!res.ok) {
    const msg = await parseGoogleError(res);
    throw new Error(msg);
  }
  return res;
}

interface DocTextElement {
  textRun?: { content?: string };
}

interface DocStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: DocTextElement[];
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        content?: DocStructuralElement[];
      }>;
    }>;
  };
}

interface GoogleDocsApiResponse {
  documentId: string;
  title?: string;
  revisionId?: string;
  body?: {
    content?: DocStructuralElement[];
  };
}

function extractElementsText(elements: DocStructuralElement[]): string {
  const chunks: string[] = [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      const line = el.paragraph.elements.map((e) => e.textRun?.content ?? "").join("");
      chunks.push(line);
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts =
          row.tableCells?.map((cell) =>
            extractElementsText(cell.content ?? []).trim(),
          ) ?? [];
        if (cellTexts.some(Boolean)) {
          chunks.push(`${cellTexts.join(" | ")}\n`);
        }
      }
    }
  }
  return chunks.join("");
}

export async function listGoogleDocs(
  accessToken: string,
  searchQuery?: string,
): Promise<DriveDocItem[]> {
  const qParts = ["mimeType='application/vnd.google-apps.document'", "trashed=false"];
  const cleanSearch = searchQuery?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(" and "),
    pageSize: "20",
    orderBy: "modifiedTime desc",
    fields: "files(id,name,modifiedTime,webViewLink,owners(displayName))",
  });

  const res = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      webViewLink?: string;
      owners?: Array<{ displayName?: string }>;
    }>;
  };

  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    ownerName: f.owners?.[0]?.displayName,
  }));
}

export async function getGoogleDoc(
  accessToken: string,
  documentId: string,
): Promise<GoogleDocContent> {
  const res = await googleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    accessToken,
  );
  const data = (await res.json()) as GoogleDocsApiResponse;
  const elements = data.body?.content ?? [];
  const lastElement = elements[elements.length - 1];
  const endIndex = typeof lastElement?.endIndex === "number" ? lastElement.endIndex : 1;
  const plainText = extractElementsText(elements).replace(/\n$/, "");

  return {
    documentId: data.documentId,
    title: data.title ?? "Documento sin título",
    revisionId: data.revisionId,
    endIndex,
    plainText,
  };
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  initialText?: string,
): Promise<GoogleDocContent> {
  const cleanTitle = title.trim() || "Minuta jurídica LexIA Paraguay";
  const createRes = await googleFetch("https://docs.googleapis.com/v1/documents", accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: cleanTitle }),
  });
  const created = (await createRes.json()) as { documentId: string; title?: string };

  const cleanText = initialText?.trim();
  if (cleanText) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: `${cleanText}\n`,
              },
            },
          ],
        }),
      },
    );
  }

  return getGoogleDoc(accessToken, created.documentId);
}

export async function replaceGoogleDocContent(
  accessToken: string,
  documentId: string,
  newText: string,
): Promise<GoogleDocContent> {
  const current = await getGoogleDoc(accessToken, documentId);
  const requests: Array<Record<string, unknown>> = [];

  if (current.endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: current.endIndex - 1,
        },
      },
    });
  }

  if (newText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: newText,
      },
    });
  }

  if (requests.length > 0) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requests }),
      },
    );
  }

  return getGoogleDoc(accessToken, documentId);
}

export async function appendToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string,
): Promise<GoogleDocContent> {
  const cleanText = textToAppend.trim();
  if (!cleanText) {
    return getGoogleDoc(accessToken, documentId);
  }
  const current = await getGoogleDoc(accessToken, documentId);
  const insertAt = Math.max(1, current.endIndex - 1);
  const prefix = current.plainText.trim().length > 0 ? "\n\n" : "";

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertAt },
              text: `${prefix}${cleanText}\n`,
            },
          },
        ],
      }),
    },
  );

  return getGoogleDoc(accessToken, documentId);
}

export async function trashGoogleDoc(accessToken: string, documentId: string): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    },
  );
}
