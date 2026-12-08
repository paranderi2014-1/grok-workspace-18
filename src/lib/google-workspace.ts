import { WorkspaceAuthExpiredError } from "@/lib/google-docs";

async function parseGoogleApiError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    return data.error?.message || `Error HTTP ${res.status}`;
  } catch {
    return `Error HTTP ${res.status}`;
  }
}

async function workspaceFetch(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new WorkspaceAuthExpiredError(
      "Tu sesión de Google Workspace expiró. Volvé a conectar tu cuenta.",
    );
  }
  if (!res.ok) {
    const msg = await parseGoogleApiError(res);
    throw new Error(msg);
  }
  return res;
}

// =========================================================
// Google Calendar API
// =========================================================
export interface CalendarSummary {
  id: string;
  summary: string;
  primary?: boolean;
  timeZone?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

export async function listCalendars(accessToken: string): Promise<CalendarSummary[]> {
  const res = await workspaceFetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=25",
    accessToken,
  );
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      primary?: boolean;
      timeZone?: string;
    }>;
  };
  return (data.items ?? []).map((c) => ({
    id: c.id,
    summary: c.summary ?? c.id,
    primary: c.primary,
    timeZone: c.timeZone,
  }));
}

export async function listCalendarEvents(
  accessToken: string,
  calendarId = "primary",
): Promise<CalendarEventItem[]> {
  const safeId = encodeURIComponent(calendarId.trim() || "primary");
  const timeMin = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "25",
    timeMin,
  });
  const res = await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${safeId}/events?${params.toString()}`,
    accessToken,
  );
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };
  return (data.items ?? []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || "(Sin título)",
    description: ev.description,
    location: ev.location,
    htmlLink: ev.htmlLink,
    start: ev.start ?? {},
    end: ev.end ?? {},
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  calendarId: string,
  input: {
    summary: string;
    description?: string;
    location?: string;
    startIso: string;
    endIso: string;
  },
): Promise<CalendarEventItem> {
  const safeId = encodeURIComponent(calendarId.trim() || "primary");
  const res = await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${safeId}/events`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        summary: input.summary.trim(),
        description: input.description?.trim() || undefined,
        location: input.location?.trim() || undefined,
        start: { dateTime: input.startIso, timeZone: "America/Asuncion" },
        end: { dateTime: input.endIso, timeZone: "America/Asuncion" },
      }),
    },
  );
  const ev = (await res.json()) as CalendarEventItem;
  return ev;
}

export async function updateCalendarEventTitle(
  accessToken: string,
  calendarId: string,
  eventId: string,
  summary: string,
  description?: string,
): Promise<CalendarEventItem> {
  const safeCal = encodeURIComponent(calendarId.trim() || "primary");
  const safeEv = encodeURIComponent(eventId.trim());
  const res = await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${safeCal}/events/${safeEv}`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        summary: summary.trim(),
        description: description?.trim() || undefined,
      }),
    },
  );
  return (await res.json()) as CalendarEventItem;
}

export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<void> {
  const safeCal = encodeURIComponent(calendarId.trim() || "primary");
  const safeEv = encodeURIComponent(eventId.trim());
  await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${safeCal}/events/${safeEv}`,
    accessToken,
    { method: "DELETE" },
  );
}

// =========================================================
// Google Tasks API
// =========================================================
export interface TaskListItem {
  id: string;
  title: string;
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: "needsAction" | "completed";
}

export async function listTaskLists(accessToken: string): Promise<TaskListItem[]> {
  const res = await workspaceFetch(
    "https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=20",
    accessToken,
  );
  const data = (await res.json()) as {
    items?: Array<{ id: string; title?: string }>;
  };
  return (data.items ?? []).map((l) => ({
    id: l.id,
    title: l.title || "Mis tareas",
  }));
}

export async function listTasks(accessToken: string, taskListId: string): Promise<TaskItem[]> {
  const safeList = encodeURIComponent(taskListId.trim() || "@default");
  const res = await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeList}/tasks?showCompleted=true&showHidden=false&maxResults=50`,
    accessToken,
  );
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      title?: string;
      notes?: string;
      due?: string;
      status?: string;
    }>;
  };
  return (data.items ?? []).map((t) => ({
    id: t.id,
    title: t.title || "(Sin título)",
    notes: t.notes,
    due: t.due,
    status: t.status === "completed" ? "completed" : "needsAction",
  }));
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  input: { title: string; notes?: string; dueIso?: string },
): Promise<TaskItem> {
  const safeList = encodeURIComponent(taskListId.trim() || "@default");
  const res = await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeList}/tasks`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: input.title.trim(),
        notes: input.notes?.trim() || undefined,
        due: input.dueIso || undefined,
      }),
    },
  );
  return (await res.json()) as TaskItem;
}

export async function updateTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  patch: { title?: string; notes?: string; status?: "needsAction" | "completed" },
): Promise<TaskItem> {
  const safeList = encodeURIComponent(taskListId.trim() || "@default");
  const safeTask = encodeURIComponent(taskId.trim());
  const res = await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeList}/tasks/${safeTask}`,
    accessToken,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
  );
  return (await res.json()) as TaskItem;
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
): Promise<void> {
  const safeList = encodeURIComponent(taskListId.trim() || "@default");
  const safeTask = encodeURIComponent(taskId.trim());
  await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${safeList}/tasks/${safeTask}`,
    accessToken,
    { method: "DELETE" },
  );
}

// =========================================================
// Google Forms API
// =========================================================
export interface DriveFormItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleFormDetail {
  formId: string;
  title: string;
  description?: string;
  responderUri?: string;
  items: Array<{
    itemId: string;
    title: string;
    required?: boolean;
  }>;
}

export interface GoogleFormResponseSummary {
  responseId: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers: Array<{ questionId: string; values: string[] }>;
}

export async function listGoogleForms(
  accessToken: string,
  searchQuery?: string,
): Promise<DriveFormItem[]> {
  const qParts = ["mimeType='application/vnd.google-apps.form'", "trashed=false"];
  const cleanSearch = searchQuery?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(" and "),
    pageSize: "20",
    orderBy: "modifiedTime desc",
    fields: "files(id,name,modifiedTime,webViewLink)",
  });
  const res = await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  const data = (await res.json()) as { files?: DriveFormItem[] };
  return data.files ?? [];
}

export async function getGoogleForm(
  accessToken: string,
  formId: string,
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${safeFormId}`,
    accessToken,
  );
  const data = (await res.json()) as {
    formId: string;
    info?: { title?: string; description?: string };
    responderUri?: string;
    items?: Array<{
      itemId?: string;
      title?: string;
      questionItem?: { question?: { required?: boolean } };
    }>;
  };
  return {
    formId: data.formId,
    title: data.info?.title || "Formulario sin título",
    description: data.info?.description,
    responderUri: data.responderUri,
    items: (data.items ?? []).map((it, idx) => ({
      itemId: it.itemId ?? `item-${idx}`,
      title: it.title || "Pregunta",
      required: it.questionItem?.question?.required,
    })),
  };
}

export async function listFormResponses(
  accessToken: string,
  formId: string,
): Promise<GoogleFormResponseSummary[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${safeFormId}/responses?pageSize=20`,
    accessToken,
  );
  const data = (await res.json()) as {
    responses?: Array<{
      responseId: string;
      lastSubmittedTime?: string;
      respondentEmail?: string;
      answers?: Record<
        string,
        { textAnswers?: { answers?: Array<{ value?: string }> } }
      >;
    }>;
  };
  return (data.responses ?? []).map((r) => ({
    responseId: r.responseId,
    lastSubmittedTime: r.lastSubmittedTime,
    respondentEmail: r.respondentEmail,
    answers: Object.entries(r.answers ?? {}).map(([questionId, ans]) => ({
      questionId,
      values: (ans.textAnswers?.answers ?? [])
        .map((a) => a.value ?? "")
        .filter(Boolean),
    })),
  }));
}

export async function createGoogleForm(
  accessToken: string,
  title: string,
  addIntakeQuestions = true,
): Promise<GoogleFormDetail> {
  const cleanTitle = title.trim() || "Ficha de admisión jurídica · LexIA";
  const createRes = await workspaceFetch("https://forms.googleapis.com/v1/forms", accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      info: {
        title: cleanTitle,
        documentTitle: cleanTitle,
      },
    }),
  });
  const created = (await createRes.json()) as { formId: string };
  const safeFormId = encodeURIComponent(created.formId);

  if (addIntakeQuestions) {
    await workspaceFetch(
      `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
      accessToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              updateFormInfo: {
                info: {
                  description:
                    "Formulario de recepción jurídica LexIA Paraguay. Los datos ingresados son confidenciales.",
                },
                updateMask: "description",
              },
            },
            {
              createItem: {
                item: {
                  title: "Nombre completo o razón social",
                  questionItem: {
                    question: { required: true, textQuestion: { paragraph: false } },
                  },
                },
                location: { index: 0 },
              },
            },
            {
              createItem: {
                item: {
                  title: "Cédula de identidad / RUC y teléfono de contacto",
                  questionItem: {
                    question: { required: true, textQuestion: { paragraph: false } },
                  },
                },
                location: { index: 1 },
              },
            },
            {
              createItem: {
                item: {
                  title: "Resumen de hechos, juzgado o consulta",
                  questionItem: {
                    question: { required: true, textQuestion: { paragraph: true } },
                  },
                },
                location: { index: 2 },
              },
            },
          ],
        }),
      },
    );
  }

  return getGoogleForm(accessToken, created.formId);
}

export async function addFormQuestion(
  accessToken: string,
  formId: string,
  questionTitle: string,
  paragraph: boolean,
  index: number,
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  await workspaceFetch(
    `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            createItem: {
              item: {
                title: questionTitle.trim(),
                questionItem: {
                  question: { required: false, textQuestion: { paragraph } },
                },
              },
              location: { index },
            },
          },
        ],
      }),
    },
  );
  return getGoogleForm(accessToken, formId);
}
