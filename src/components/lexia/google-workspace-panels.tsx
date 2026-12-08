import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
  Square,
  Trash2,
} from "lucide-react";
import type { Caso } from "@/lib/lexia-data";
import { useFirebaseAuth } from "@/lib/firebase-context";
import { WorkspaceAuthExpiredError } from "@/lib/google-docs";
import {
  addFormQuestion,
  createCalendarEvent,
  createGoogleForm,
  createTask,
  deleteCalendarEvent,
  deleteTask,
  getGoogleForm,
  listCalendarEvents,
  listCalendars,
  listFormResponses,
  listGoogleForms,
  listTaskLists,
  listTasks,
  updateCalendarEventTitle,
  updateTask,
  type CalendarEventItem,
  type CalendarSummary,
  type DriveFormItem,
  type GoogleFormDetail,
  type GoogleFormResponseSummary,
  type TaskItem,
  type TaskListItem,
} from "@/lib/google-workspace";
import { GoogleSignInButton } from "@/components/lexia/google-sign-in-button";

function WorkspaceAuthGate({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { user, authReady, authBusy, authError, signInWithGoogle } = useFirebaseAuth();

  if (!authReady) {
    return (
      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <Loader2 size={14} className="animate-spin" />
        Verificando sesión...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
      <div className="ia-head">{title}</div>
      <p className="text-sm text-[var(--soft)]">
        {user
          ? `Sesión iniciada como ${user.email || user.displayName}. ${description}`
          : description}
      </p>
      <div>
        <GoogleSignInButton
          disabled={authBusy}
          label="Sign in with Google"
          onClick={() => void signInWithGoogle()}
        />
      </div>
      {authError ? (
        <p className="text-xs text-[var(--danger)]" role="alert">
          {authError}
        </p>
      ) : null}
    </div>
  );
}

function ConfirmModal({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-5 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--gold)]" />
          <div>
            <h3 className="text-base font-semibold text-[var(--fg)]">{title}</h3>
            <p className="mt-2 text-sm text-[var(--soft)]">{message}</p>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.2rem", padding: "0.35rem 0.9rem", fontSize: "0.82rem" }}
            onClick={onCancel}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-gold"
            style={{ minHeight: "2.2rem", padding: "0.35rem 0.95rem", fontSize: "0.82rem" }}
            onClick={onConfirm}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

// =========================================================
// Google Calendar Panel
// =========================================================
export function GoogleCalendarPanel({ activeCase }: { activeCase: Caso }) {
  const { workspaceAccessToken, clearWorkspaceToken } = useFirebaseAuth();
  const [calendars, setCalendars] = useState<CalendarSummary[]>([]);
  const [selectedCalId, setSelectedCalId] = useState("primary");
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [summary, setSummary] = useState("");
  const [location, setLocation] = useState("");
  const [startLocal, setStartLocal] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(9, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  const [pendingConfirm, setPendingConfirm] = useState<
    | { type: "delete"; event: CalendarEventItem }
    | { type: "rename"; event: CalendarEventItem; nextSummary: string }
    | null
  >(null);

  const handleErr = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        clearWorkspaceToken();
      }
      setError(err instanceof Error ? err.message : "Error en Google Calendar.");
    },
    [clearWorkspaceToken],
  );

  const loadCalendarData = useCallback(
    async (calId: string) => {
      if (!workspaceAccessToken) return;
      setBusy(true);
      setError(null);
      try {
        const [calList, evList] = await Promise.all([
          listCalendars(workspaceAccessToken),
          listCalendarEvents(workspaceAccessToken, calId),
        ]);
        setCalendars(calList);
        setEvents(evList);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusy(false);
      }
    },
    [workspaceAccessToken, handleErr],
  );

  useEffect(() => {
    if (workspaceAccessToken) {
      void loadCalendarData(selectedCalId);
    }
  }, [workspaceAccessToken, selectedCalId, loadCalendarData]);

  async function handleCreateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!workspaceAccessToken || !summary.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const startDate = new Date(startLocal);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      await createCalendarEvent(workspaceAccessToken, selectedCalId, {
        summary,
        location,
        description: `Expediente ${activeCase.id} (${activeCase.materia}) · ${activeCase.titulo}`,
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
      });
      setSummary("");
      setLocation("");
      setStatusMsg("Evento agendado en Google Calendar.");
      await loadCalendarData(selectedCalId);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmed() {
    if (!workspaceAccessToken || !pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (action.type === "delete") {
        await deleteCalendarEvent(workspaceAccessToken, selectedCalId, action.event.id);
        setStatusMsg(`Evento "${action.event.summary}" eliminado.`);
      } else {
        await updateCalendarEventTitle(
          workspaceAccessToken,
          selectedCalId,
          action.event.id,
          action.nextSummary,
          action.event.description,
        );
        setStatusMsg(`Evento actualizado a "${action.nextSummary}".`);
      }
      await loadCalendarData(selectedCalId);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  if (!workspaceAccessToken) {
    return (
      <WorkspaceAuthGate
        title="Google Calendar · Audiencias y plazos"
        description="Conectá tu cuenta de Google para consultar audiencias, agendar vencimientos procesales y administrar tu agenda jurídica."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <Calendar size={14} />
            Google Calendar · Agenda judicial y plazos
          </div>
          <p className="meta mt-1">
            Expediente vinculado: <strong className="text-[var(--fg)]">{activeCase.id}</strong> ·{" "}
            {activeCase.plazo}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="field"
            style={{ padding: "0.4rem 0.7rem", fontSize: "0.8rem", width: "auto" }}
            value={selectedCalId}
            onChange={(e) => setSelectedCalId(e.target.value)}
          >
            {calendars.length === 0 ? <option value="primary">Calendario principal</option> : null}
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.summary}
                {c.primary ? " (Principal)" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.2rem", padding: "0.35rem 0.7rem" }}
            onClick={() => void loadCalendarData(selectedCalId)}
            aria-label="Actualizar calendario"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {statusMsg ? (
        <p role="status" className="text-xs text-[var(--ok)]">
          {statusMsg}
        </p>
      ) : null}

      <form
        onSubmit={handleCreateEvent}
        className="flex flex-col gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="meta">Agendar audiencia o vencimiento</span>
          <button
            type="button"
            className="text-xs font-semibold text-[var(--gold)] hover:underline"
            onClick={() => {
              setSummary(`Vencimiento ${activeCase.id} · ${activeCase.titulo}`);
              setLocation(activeCase.sede);
            }}
          >
            Cargar datos de {activeCase.id}
          </button>
        </div>
        <div className="grid gap-2 md:grid-cols-3">
          <input
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Audiencia / Vencimiento..."
            required
          />
          <input
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Juzgado / Sede (opcional)"
          />
          <input
            type="datetime-local"
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={startLocal}
            onChange={(e) => setStartLocal(e.target.value)}
            required
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="btn btn-gold"
            disabled={busy || !summary.trim()}
            style={{ minHeight: "2.2rem", padding: "0.35rem 0.95rem", fontSize: "0.8rem" }}
          >
            <Plus size={14} />
            Agendar en Calendar
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-2">
        <span className="meta">Próximos eventos ({events.length})</span>
        {busy && events.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">Cargando eventos...</p>
        ) : events.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">No hay eventos próximos en este calendario.</p>
        ) : (
          events.map((ev) => {
            const when = ev.start.dateTime
              ? new Date(ev.start.dateTime).toLocaleString("es-PY", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : ev.start.date || "Fecha por definir";
            return (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs"
              >
                <div>
                  <strong className="text-sm text-[var(--fg)]">{ev.summary}</strong>
                  <p className="text-[var(--muted)]">
                    {when}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {ev.htmlLink ? (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost"
                      style={{ minHeight: "2rem", padding: "0.25rem 0.65rem", fontSize: "0.75rem" }}
                    >
                      <ExternalLink size={12} />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: "2rem", padding: "0.25rem 0.65rem", fontSize: "0.75rem" }}
                    onClick={() =>
                      setPendingConfirm({
                        type: "rename",
                        event: ev,
                        nextSummary: ev.summary.startsWith("[Verificado]")
                          ? ev.summary
                          : `[Verificado] ${ev.summary}`,
                      })
                    }
                  >
                    Marcar verificado
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{
                      minHeight: "2rem",
                      padding: "0.25rem 0.65rem",
                      fontSize: "0.75rem",
                      color: "var(--danger)",
                    }}
                    onClick={() => setPendingConfirm({ type: "delete", event: ev })}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pendingConfirm ? (
        <ConfirmModal
          title={
            pendingConfirm.type === "delete"
              ? "Confirmar eliminación de evento"
              : "Confirmar actualización de evento"
          }
          message={
            pendingConfirm.type === "delete"
              ? `¿Confirmás eliminar permanentemente el evento «${pendingConfirm.event.summary}» de Google Calendar?`
              : `¿Confirmás actualizar el título del evento a «${pendingConfirm.nextSummary}» en Google Calendar?`
          }
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => void executeConfirmed()}
        />
      ) : null}
    </div>
  );
}

// =========================================================
// Google Tasks Panel
// =========================================================
export function GoogleTasksPanel({ activeCase }: { activeCase: Caso }) {
  const { workspaceAccessToken, clearWorkspaceToken } = useFirebaseAuth();
  const [lists, setLists] = useState<TaskListItem[]>([]);
  const [selectedListId, setSelectedListId] = useState("@default");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<
    | { type: "toggle"; task: TaskItem; nextStatus: "needsAction" | "completed" }
    | { type: "delete"; task: TaskItem }
    | null
  >(null);

  const handleErr = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        clearWorkspaceToken();
      }
      setError(err instanceof Error ? err.message : "Error en Google Tasks.");
    },
    [clearWorkspaceToken],
  );

  const loadTasks = useCallback(
    async (listId: string) => {
      if (!workspaceAccessToken) return;
      setBusy(true);
      setError(null);
      try {
        const [taskLists, taskItems] = await Promise.all([
          listTaskLists(workspaceAccessToken),
          listTasks(workspaceAccessToken, listId),
        ]);
        setLists(taskLists);
        setTasks(taskItems);
      } catch (err) {
        handleErr(err);
      } finally {
        setBusy(false);
      }
    },
    [workspaceAccessToken, handleErr],
  );

  useEffect(() => {
    if (workspaceAccessToken) {
      void loadTasks(selectedListId);
    }
  }, [workspaceAccessToken, selectedListId, loadTasks]);

  async function handleCreateTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!workspaceAccessToken || !newTitle.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      await createTask(workspaceAccessToken, selectedListId, {
        title: newTitle,
        notes: `Expediente ${activeCase.id} · ${activeCase.materia}`,
        dueIso: newDue ? new Date(`${newDue}T12:00:00Z`).toISOString() : undefined,
      });
      setNewTitle("");
      setNewDue("");
      setStatusMsg("Tarea agregada en Google Tasks.");
      await loadTasks(selectedListId);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmed() {
    if (!workspaceAccessToken || !pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (action.type === "toggle") {
        await updateTask(workspaceAccessToken, selectedListId, action.task.id, {
          status: action.nextStatus,
        });
        setStatusMsg(
          action.nextStatus === "completed"
            ? `Tarea "${action.task.title}" completada.`
            : `Tarea "${action.task.title}" reabierta.`,
        );
      } else {
        await deleteTask(workspaceAccessToken, selectedListId, action.task.id);
        setStatusMsg(`Tarea "${action.task.title}" eliminada.`);
      }
      await loadTasks(selectedListId);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  if (!workspaceAccessToken) {
    return (
      <WorkspaceAuthGate
        title="Google Tasks · Diligencias y seguimiento"
        description="Conectá tu cuenta de Google para gestionar diligencias procesales, vencimientos y tareas del estudio en Google Tasks."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <CheckSquare size={14} />
            Google Tasks · Diligencias del estudio
          </div>
          <p className="meta mt-1">
            Expediente en curso: <strong className="text-[var(--fg)]">{activeCase.id}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="field"
            style={{ padding: "0.4rem 0.7rem", fontSize: "0.8rem", width: "auto" }}
            value={selectedListId}
            onChange={(e) => setSelectedListId(e.target.value)}
          >
            {lists.length === 0 ? <option value="@default">Lista predeterminada</option> : null}
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.2rem", padding: "0.35rem 0.7rem" }}
            onClick={() => void loadTasks(selectedListId)}
            aria-label="Actualizar tareas"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {statusMsg ? (
        <p role="status" className="text-xs text-[var(--ok)]">
          {statusMsg}
        </p>
      ) : null}

      <form
        onSubmit={handleCreateTask}
        className="flex flex-col gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="meta">Nueva diligencia en Google Tasks</span>
          <button
            type="button"
            className="text-xs font-semibold text-[var(--gold)] hover:underline"
            onClick={() =>
              setNewTitle(`Presentar escrito · ${activeCase.id} (${activeCase.plazo})`)
            }
          >
            Cargar tarea desde {activeCase.id}
          </button>
        </div>
        <div className="grid gap-2 md:grid-cols-[1fr_160px_auto]">
          <input
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Ej. Presentar contestación de demanda..."
            required
          />
          <input
            type="date"
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={newDue}
            onChange={(e) => setNewDue(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-gold"
            disabled={busy || !newTitle.trim()}
            style={{ minHeight: "2.4rem", padding: "0.35rem 0.9rem", fontSize: "0.8rem" }}
          >
            <Plus size={14} />
            Agregar
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-2">
        <span className="meta">Tareas ({tasks.length})</span>
        {tasks.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">Sin tareas registradas en esta lista.</p>
        ) : (
          tasks.map((t) => {
            const done = t.status === "completed";
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs"
              >
                <button
                  type="button"
                  className="flex items-center gap-2.5 text-left"
                  onClick={() =>
                    setPendingConfirm({
                      type: "toggle",
                      task: t,
                      nextStatus: done ? "needsAction" : "completed",
                    })
                  }
                >
                  {done ? (
                    <CheckCircle2 size={16} className="shrink-0 text-[var(--ok)]" />
                  ) : (
                    <Square size={16} className="shrink-0 text-[var(--gold)]" />
                  )}
                  <div>
                    <strong className={done ? "line-through text-[var(--muted)]" : "text-[var(--fg)]"}>
                      {t.title}
                    </strong>
                    {t.due ? (
                      <span className="block text-[11px] text-[var(--muted)]">
                        Vence: {new Date(t.due).toLocaleDateString("es-PY")}
                      </span>
                    ) : null}
                  </div>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{
                    minHeight: "2rem",
                    padding: "0.25rem 0.65rem",
                    fontSize: "0.75rem",
                    color: "var(--danger)",
                  }}
                  onClick={() => setPendingConfirm({ type: "delete", task: t })}
                  aria-label={`Eliminar tarea ${t.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {pendingConfirm ? (
        <ConfirmModal
          title={
            pendingConfirm.type === "delete"
              ? "Confirmar eliminación de tarea"
              : "Confirmar actualización de tarea"
          }
          message={
            pendingConfirm.type === "delete"
              ? `¿Confirmás eliminar permanentemente la tarea «${pendingConfirm.task.title}» de Google Tasks?`
              : pendingConfirm.nextStatus === "completed"
                ? `¿Confirmás marcar la tarea «${pendingConfirm.task.title}» como completada en Google Tasks?`
                : `¿Confirmás reabrir la tarea «${pendingConfirm.task.title}» como pendiente en Google Tasks?`
          }
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => void executeConfirmed()}
        />
      ) : null}
    </div>
  );
}

// =========================================================
// Google Forms Panel
// =========================================================
export function GoogleFormsPanel({ activeCase }: { activeCase: Caso }) {
  const { workspaceAccessToken, clearWorkspaceToken } = useFirebaseAuth();
  const [formsList, setFormsList] = useState<DriveFormItem[]>([]);
  const [formInput, setFormInput] = useState("");
  const [selectedForm, setSelectedForm] = useState<GoogleFormDetail | null>(null);
  const [responses, setResponses] = useState<GoogleFormResponseSummary[]>([]);
  const [newFormTitle, setNewFormTitle] = useState("");
  const [newQuestionTitle, setNewQuestionTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    formId: string;
    formTitle: string;
    questionTitle: string;
    index: number;
  } | null>(null);

  const handleErr = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        clearWorkspaceToken();
      }
      setError(err instanceof Error ? err.message : "Error en Google Forms.");
    },
    [clearWorkspaceToken],
  );

  const fetchFormsList = useCallback(async () => {
    if (!workspaceAccessToken) return;
    setBusy(true);
    setError(null);
    try {
      const items = await listGoogleForms(workspaceAccessToken);
      setFormsList(items);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }, [workspaceAccessToken, handleErr]);

  useEffect(() => {
    if (workspaceAccessToken) {
      void fetchFormsList();
    }
  }, [workspaceAccessToken, fetchFormsList]);

  async function handleOpenForm(rawIdOrUrl: string) {
    if (!workspaceAccessToken) return;
    const match = rawIdOrUrl.trim().match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/);
    const id = match?.[1] || rawIdOrUrl.trim();
    if (!id) return;

    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const [detail, respList] = await Promise.all([
        getGoogleForm(workspaceAccessToken, id),
        listFormResponses(workspaceAccessToken, id),
      ]);
      setSelectedForm(detail);
      setResponses(respList);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateIntakeForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!workspaceAccessToken) return;
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const title =
        newFormTitle.trim() || `Admisión jurídica · ${activeCase.materia} (${activeCase.id})`;
      const created = await createGoogleForm(workspaceAccessToken, title, true);
      setSelectedForm(created);
      setResponses([]);
      setNewFormTitle("");
      setStatusMsg(`Formulario "${created.title}" creado en Google Forms.`);
      await fetchFormsList();
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  async function executeAddQuestion() {
    if (!workspaceAccessToken || !pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const updated = await addFormQuestion(
        workspaceAccessToken,
        action.formId,
        action.questionTitle,
        false,
        action.index,
      );
      setSelectedForm(updated);
      setNewQuestionTitle("");
      setStatusMsg(`Pregunta agregada al formulario "${updated.title}".`);
    } catch (err) {
      handleErr(err);
    } finally {
      setBusy(false);
    }
  }

  if (!workspaceAccessToken) {
    return (
      <WorkspaceAuthGate
        title="Google Forms · Admisión de clientes y relevamientos"
        description="Conectá tu cuenta de Google para crear formularios de admisión jurídica, inspeccionar preguntas y consultar respuestas recibidas."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <ClipboardList size={14} />
            Google Forms · Fichas y respuestas
          </div>
          <p className="meta mt-1">
            Creá formularios de admisión para clientes o consultá respuestas en vivo.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ minHeight: "2.2rem", padding: "0.35rem 0.7rem" }}
          onClick={() => void fetchFormsList()}
          aria-label="Actualizar formularios"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {statusMsg ? (
        <p role="status" className="text-xs text-[var(--ok)]">
          {statusMsg}
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <form onSubmit={handleCreateIntakeForm} className="flex gap-2">
          <input
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={newFormTitle}
            onChange={(e) => setNewFormTitle(e.target.value)}
            placeholder={`Nuevo formulario (ej. Admisión ${activeCase.materia})`}
          />
          <button
            type="submit"
            className="btn btn-gold"
            disabled={busy}
            style={{ minHeight: "2.4rem", padding: "0.35rem 0.85rem", fontSize: "0.8rem" }}
          >
            <Plus size={14} />
            Crear
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleOpenForm(formInput);
          }}
          className="flex gap-2"
        >
          <input
            className="field"
            style={{ padding: "0.55rem 0.75rem", fontSize: "0.84rem" }}
            value={formInput}
            onChange={(e) => setFormInput(e.target.value)}
            placeholder="Pegar URL o Form ID..."
          />
          <button
            type="submit"
            className="btn btn-ghost"
            disabled={busy || !formInput.trim()}
            style={{ minHeight: "2.4rem", padding: "0.35rem 0.85rem", fontSize: "0.8rem" }}
          >
            <FolderOpen size={14} />
            Abrir
          </button>
        </form>
      </div>

      <div className="grid gap-3 lg:grid-cols-[240px_1fr]">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5">
          <span className="meta mb-2">Formularios en Drive ({formsList.length})</span>
          {formsList.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              No se encontraron formularios. Podés crear una ficha de admisión arriba.
            </p>
          ) : (
            <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {formsList.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => void handleOpenForm(f.id)}
                  className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-left text-xs transition hover:border-[var(--gold)]"
                >
                  <strong className="block truncate text-[var(--fg)]">{f.name}</strong>
                  <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                    {f.modifiedTime
                      ? new Date(f.modifiedTime).toLocaleDateString("es-PY")
                      : "Google Form"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
          {selectedForm ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
                <div>
                  <span className="meta">Form ID: {selectedForm.formId}</span>
                  <h4 className="text-base font-semibold text-[var(--fg)]">{selectedForm.title}</h4>
                </div>
                {selectedForm.responderUri ? (
                  <a
                    href={selectedForm.responderUri}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost"
                    style={{ minHeight: "2rem", padding: "0.3rem 0.7rem", fontSize: "0.75rem" }}
                  >
                    Enlace público
                    <ExternalLink size={12} />
                  </a>
                ) : null}
              </div>

              <div>
                <span className="meta mb-1">Preguntas ({selectedForm.items.length})</span>
                <ul className="space-y-1 text-xs text-[var(--soft)]">
                  {selectedForm.items.map((it) => (
                    <li
                      key={it.itemId}
                      className="rounded border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5"
                    >
                      {it.title}
                      {it.required ? " *" : ""}
                    </li>
                  ))}
                </ul>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newQuestionTitle.trim()) return;
                  setPendingConfirm({
                    formId: selectedForm.formId,
                    formTitle: selectedForm.title,
                    questionTitle: newQuestionTitle.trim(),
                    index: selectedForm.items.length,
                  });
                }}
                className="flex gap-2"
              >
                <input
                  className="field"
                  style={{ padding: "0.5rem 0.75rem", fontSize: "0.82rem" }}
                  value={newQuestionTitle}
                  onChange={(e) => setNewQuestionTitle(e.target.value)}
                  placeholder="Agregar nueva pregunta al formulario..."
                />
                <button
                  type="submit"
                  className="btn btn-gold"
                  disabled={busy || !newQuestionTitle.trim()}
                  style={{ minHeight: "2.2rem", padding: "0.35rem 0.85rem", fontSize: "0.78rem" }}
                >
                  Agregar
                </button>
              </form>

              <div>
                <span className="meta mb-1">Respuestas recibidas ({responses.length})</span>
                {responses.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">Aún no hay respuestas registradas.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {responses.map((r) => (
                      <li
                        key={r.responseId}
                        className="rounded border border-[var(--line)] bg-[var(--surface)] p-2"
                      >
                        <span className="block text-[11px] text-[var(--muted)]">
                          {r.lastSubmittedTime
                            ? new Date(r.lastSubmittedTime).toLocaleString("es-PY")
                            : r.responseId}
                          {r.respondentEmail ? ` · ${r.respondentEmail}` : ""}
                        </span>
                        <p className="mt-1 text-[var(--soft)]">
                          {r.answers.map((a) => a.values.join(", ")).join(" | ")}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              Seleccioná un formulario de Drive, pegá su ID o creá una ficha de admisión jurídica.
            </p>
          )}
        </div>
      </div>

      {pendingConfirm ? (
        <ConfirmModal
          title="Confirmar modificación de formulario"
          message={`¿Confirmás agregar la pregunta «${pendingConfirm.questionTitle}» al formulario «${pendingConfirm.formTitle}» en Google Forms?`}
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => void executeAddQuestion()}
        />
      ) : null}
    </div>
  );
}
