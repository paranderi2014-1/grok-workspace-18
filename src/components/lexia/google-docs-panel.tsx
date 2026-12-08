import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import type { Caso } from "@/lib/lexia-data";
import { useFirebaseAuth } from "@/lib/firebase-context";
import {
  appendToGoogleDoc,
  createGoogleDoc,
  getGoogleDoc,
  listGoogleDocs,
  replaceGoogleDocContent,
  trashGoogleDoc,
  WorkspaceAuthExpiredError,
  type DriveDocItem,
  type GoogleDocContent,
} from "@/lib/google-docs";

import { GoogleSignInButton } from "@/components/lexia/google-sign-in-button";

type PendingConfirmation =
  | {
      type: "replace";
      documentId: string;
      title: string;
      nextText: string;
    }
  | {
      type: "append";
      documentId: string;
      title: string;
      appendText: string;
    }
  | {
      type: "trash";
      documentId: string;
      title: string;
    };

function extractDocIdFromInput(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  return trimmed;
}

function buildCaseBriefText(caso: Caso): string {
  const hitosText =
    caso.hitos.length > 0
      ? caso.hitos.map((h) => `- ${h.t}: ${h.d}`).join("\n")
      : "- Sin hitos registrados";
  return [
    `LEXIA PARAGUAY · MINUTA DE EXPEDIENTE`,
    `Expediente: ${caso.id} · ${caso.materia}`,
    `Carátula: ${caso.titulo}`,
    `Sede / Juzgado: ${caso.sede}`,
    `Estado: ${caso.estado} (${caso.avance}%)`,
    `Plazo procesal: ${caso.plazo} · Vencimiento: ${caso.vence} · Riesgo: ${caso.riesgo}`,
    ``,
    `Síntesis jurídica orientativa:`,
    caso.ia,
    ``,
    `Hitos del expediente:`,
    hitosText,
    ``,
    `Nota profesional: Documento de apoyo sujeto a verificación y firma por abogado matriculado.`,
  ].join("\n");
}

export function GoogleDocsPanel({ activeCase }: { activeCase: Caso }) {
  const {
    user,
    authReady,
    authBusy,
    authError,
    workspaceAccessToken,
    signInWithGoogle,
    clearWorkspaceToken,
  } = useFirebaseAuth();

  const [docsList, setDocsList] = useState<DriveDocItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [directDocInput, setDirectDocInput] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocContent | null>(null);
  const [editorText, setEditorText] = useState("");
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocBody, setNewDocBody] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [busyList, setBusyList] = useState(false);
  const [busyDoc, setBusyDoc] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthExpiredError) {
        clearWorkspaceToken();
        setErrorMessage(err.message);
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : "Error al operar con Google Docs.");
    },
    [clearWorkspaceToken],
  );

  const fetchDocs = useCallback(
    async (queryText?: string) => {
      if (!workspaceAccessToken) return;
      setBusyList(true);
      setErrorMessage(null);
      try {
        const items = await listGoogleDocs(workspaceAccessToken, queryText);
        setDocsList(items);
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyList(false);
      }
    },
    [workspaceAccessToken, handleApiError],
  );

  useEffect(() => {
    if (workspaceAccessToken) {
      void fetchDocs();
    } else {
      setDocsList([]);
      setSelectedDoc(null);
      setEditorText("");
    }
  }, [workspaceAccessToken, fetchDocs]);

  async function handleOpenDoc(documentId: string) {
    if (!workspaceAccessToken) return;
    setBusyDoc(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const doc = await getGoogleDoc(workspaceAccessToken, documentId);
      setSelectedDoc(doc);
      setEditorText(doc.plainText);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyDoc(false);
    }
  }

  async function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await fetchDocs(searchQuery);
  }

  async function handleOpenDirectDoc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = extractDocIdFromInput(directDocInput);
    if (!id) return;
    await handleOpenDoc(id);
  }

  async function handleCreateDocSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!workspaceAccessToken) return;
    setBusyDoc(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await createGoogleDoc(workspaceAccessToken, newDocTitle, newDocBody);
      setSelectedDoc(created);
      setEditorText(created.plainText);
      setShowCreateForm(false);
      setNewDocTitle("");
      setNewDocBody("");
      setStatusMessage(`Documento "${created.title}" creado en Google Docs.`);
      await fetchDocs(searchQuery);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyDoc(false);
    }
  }

  async function handleCreateFromActiveCase() {
    if (!workspaceAccessToken) return;
    setBusyDoc(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const title = `${activeCase.id} · ${activeCase.titulo}`;
      const body = buildCaseBriefText(activeCase);
      const created = await createGoogleDoc(workspaceAccessToken, title, body);
      setSelectedDoc(created);
      setEditorText(created.plainText);
      setStatusMessage(`Minuta "${created.title}" creada en Google Docs.`);
      await fetchDocs(searchQuery);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyDoc(false);
    }
  }

  async function executeConfirmedMutation() {
    if (!workspaceAccessToken || !pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setBusyDoc(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (action.type === "replace") {
        const updated = await replaceGoogleDocContent(
          workspaceAccessToken,
          action.documentId,
          action.nextText,
        );
        setSelectedDoc(updated);
        setEditorText(updated.plainText);
        setStatusMessage(`Contenido actualizado en "${updated.title}".`);
      } else if (action.type === "append") {
        const updated = await appendToGoogleDoc(
          workspaceAccessToken,
          action.documentId,
          action.appendText,
        );
        setSelectedDoc(updated);
        setEditorText(updated.plainText);
        setStatusMessage(`Síntesis del expediente agregada en "${updated.title}".`);
      } else if (action.type === "trash") {
        await trashGoogleDoc(workspaceAccessToken, action.documentId);
        if (selectedDoc?.documentId === action.documentId) {
          setSelectedDoc(null);
          setEditorText("");
        }
        setStatusMessage(`Documento "${action.title}" enviado a la papelera de Google Drive.`);
        await fetchDocs(searchQuery);
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyDoc(false);
    }
  }

  if (!authReady) {
    return (
      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <Loader2 size={14} className="animate-spin" />
        Verificando sesión...
      </div>
    );
  }

  if (!workspaceAccessToken) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
        <div className="ia-head">
          <FileText size={14} />
          Google Docs · Escritos y minutas del estudio
        </div>
        <p className="text-sm text-[var(--soft)]">
          {user
            ? `Sesión iniciada como ${user.email || user.displayName}. Para acceder y editar tus documentos de Google Docs en vivo, autorizá la conexión de Google Workspace en esta sesión.`
            : "Conectá tu cuenta de Google para abrir, crear, actualizar y organizar escritos jurídicos directamente en Google Docs."}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <GoogleSignInButton
            disabled={authBusy}
            label={user ? "Sign in with Google" : "Sign in with Google"}
            onClick={() => void signInWithGoogle()}
          />
        </div>
        {authError ? (
          <p className="text-xs text-[var(--danger)]" role="alert">
            {authError}
          </p>
        ) : null}
        <p className="fine" style={{ marginTop: 0 }}>
          Los permisos de edición se solicitan en memoria solo durante esta sesión y cualquier
          modificación o eliminación exige tu confirmación explícita.
        </p>
      </div>
    );
  }

  const activeDriveMeta = docsList.find((d) => d.id === selectedDoc?.documentId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <FileText size={14} />
            Google Docs · Escritos y minutas en Drive
          </div>
          <p className="meta mt-1">
            Cuenta conectada: <strong className="text-[var(--fg)]">{user?.email}</strong> ·
            Expediente activo: <strong className="text-[var(--fg)]">{activeCase.id}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.15rem", padding: "0.35rem 0.75rem", fontSize: "0.78rem" }}
            disabled={busyDoc}
            onClick={() => setShowCreateForm((v) => !v)}
          >
            <FilePlus2 size={14} />
            {showCreateForm ? "Cerrar" : "Nuevo Doc"}
          </button>
          <button
            type="button"
            className="btn btn-gold"
            style={{ minHeight: "2.15rem", padding: "0.35rem 0.85rem", fontSize: "0.78rem" }}
            disabled={busyDoc}
            onClick={() => void handleCreateFromActiveCase()}
          >
            Exportar {activeCase.id} a Google Docs
          </button>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/45 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="rounded-lg border border-[var(--ok)]/45 bg-[var(--ok)]/10 p-2.5 text-xs text-[var(--ok)]"
        >
          {statusMessage}
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={handleCreateDocSubmit}
          className="flex flex-col gap-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--bg)] p-3"
        >
          <span className="meta">Crear nuevo Google Doc</span>
          <input
            className="field"
            value={newDocTitle}
            onChange={(e) => setNewDocTitle(e.target.value)}
            placeholder="Título del escrito o minuta (ej. Demanda de cobro - Borrador)"
            required
            maxLength={180}
          />
          <textarea
            className="area"
            style={{ minHeight: "5rem" }}
            value={newDocBody}
            onChange={(e) => setNewDocBody(e.target.value)}
            placeholder="Texto inicial opcional..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="btn btn-gold"
              disabled={busyDoc || !newDocTitle.trim()}
              style={{ minHeight: "2.2rem", padding: "0.35rem 0.9rem", fontSize: "0.8rem" }}
            >
              {busyDoc ? "Creando..." : "Crear en Google Docs"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <input
            className="field"
            style={{ padding: "0.55rem 0.8rem", fontSize: "0.84rem" }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar en tus Google Docs..."
          />
          <button
            type="submit"
            className="btn btn-ghost"
            style={{ minHeight: "2.4rem", padding: "0.4rem 0.75rem" }}
            disabled={busyList}
            aria-label="Buscar documentos"
          >
            {busyList ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.4rem", padding: "0.4rem 0.75rem" }}
            disabled={busyList}
            onClick={() => void fetchDocs(searchQuery)}
            aria-label="Actualizar lista"
          >
            <RefreshCw size={15} />
          </button>
        </form>

        <form onSubmit={handleOpenDirectDoc} className="flex gap-2">
          <input
            className="field"
            style={{ padding: "0.55rem 0.8rem", fontSize: "0.84rem" }}
            value={directDocInput}
            onChange={(e) => setDirectDocInput(e.target.value)}
            placeholder="Pegar URL o ID de Google Doc..."
          />
          <button
            type="submit"
            className="btn btn-ghost"
            style={{ minHeight: "2.4rem", padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}
            disabled={busyDoc || !directDocInput.trim()}
          >
            <FolderOpen size={15} />
            Abrir
          </button>
        </form>
      </div>

      <div className="grid gap-3 lg:grid-cols-[240px_1fr]">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5">
          <span className="meta mb-2">Tus documentos ({docsList.length})</span>
          {busyList && docsList.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">Cargando Google Docs...</p>
          ) : docsList.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              No se encontraron documentos con ese criterio.
            </p>
          ) : (
            <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {docsList.map((doc) => {
                const isSelected = selectedDoc?.documentId === doc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => void handleOpenDoc(doc.id)}
                    className="rounded-lg border px-2.5 py-2 text-left text-xs transition"
                    style={{
                      borderColor: isSelected ? "var(--gold)" : "var(--line)",
                      background: isSelected
                        ? "color-mix(in srgb, var(--gold) 12%, transparent)"
                        : "var(--surface)",
                    }}
                  >
                    <strong className="block truncate text-[var(--fg)]">{doc.name}</strong>
                    <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                      {doc.modifiedTime
                        ? new Date(doc.modifiedTime).toLocaleDateString("es-PY")
                        : "Google Doc"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
          {busyDoc && !selectedDoc ? (
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <Loader2 size={14} className="animate-spin" />
              Leyendo Google Doc...
            </div>
          ) : selectedDoc ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
                <div>
                  <span className="meta">ID: {selectedDoc.documentId}</span>
                  <h4 className="text-base font-semibold text-[var(--fg)]">{selectedDoc.title}</h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={
                      activeDriveMeta?.webViewLink ||
                      `https://docs.google.com/document/d/${selectedDoc.documentId}/edit`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost"
                    style={{ minHeight: "2rem", padding: "0.3rem 0.7rem", fontSize: "0.75rem" }}
                  >
                    Abrir en Docs
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{
                      minHeight: "2rem",
                      padding: "0.3rem 0.7rem",
                      fontSize: "0.75rem",
                      color: "var(--danger)",
                    }}
                    disabled={busyDoc}
                    onClick={() =>
                      setPendingConfirm({
                        type: "trash",
                        documentId: selectedDoc.documentId,
                        title: selectedDoc.title,
                      })
                    }
                  >
                    <Trash2 size={13} />
                    Papelera
                  </button>
                </div>
              </div>

              <textarea
                className="area"
                style={{ minHeight: "12rem", fontSize: "0.88rem", lineHeight: 1.55 }}
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                aria-label="Contenido del documento de Google Docs"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: "2.2rem", padding: "0.35rem 0.8rem", fontSize: "0.78rem" }}
                  disabled={busyDoc}
                  onClick={() =>
                    setPendingConfirm({
                      type: "append",
                      documentId: selectedDoc.documentId,
                      title: selectedDoc.title,
                      appendText: buildCaseBriefText(activeCase),
                    })
                  }
                >
                  Insertar nota de {activeCase.id} al final
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{ minHeight: "2.2rem", padding: "0.35rem 0.95rem", fontSize: "0.8rem" }}
                  disabled={busyDoc}
                  onClick={() =>
                    setPendingConfirm({
                      type: "replace",
                      documentId: selectedDoc.documentId,
                      title: selectedDoc.title,
                      nextText: editorText,
                    })
                  }
                >
                  <Save size={14} />
                  Guardar cambios en Docs
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--muted)]">
              Seleccioná un Google Doc de la lista, pegá su URL/ID o exportá el expediente activo
              para comenzar a editar.
            </p>
          )}
        </div>
      </div>

      {pendingConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gdocs-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              <div>
                <h3 id="gdocs-confirm-title" className="text-base font-semibold text-[var(--fg)]">
                  {pendingConfirm.type === "trash"
                    ? "Confirmar envío a la papelera"
                    : pendingConfirm.type === "append"
                      ? "Confirmar inserción en Google Docs"
                      : "Confirmar actualización en Google Docs"}
                </h3>
                <p className="mt-2 text-sm text-[var(--soft)]">
                  {pendingConfirm.type === "trash"
                    ? `¿Confirmás mover el documento «${pendingConfirm.title}» a la papelera de Google Drive?`
                    : pendingConfirm.type === "append"
                      ? `¿Confirmás insertar la síntesis del expediente ${activeCase.id} al final del documento «${pendingConfirm.title}»?`
                      : `¿Confirmás sobrescribir el contenido actual del documento «${pendingConfirm.title}» en Google Docs con el texto del editor?`}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: "2.2rem", padding: "0.35rem 0.9rem", fontSize: "0.82rem" }}
                onClick={() => setPendingConfirm(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-gold"
                style={{ minHeight: "2.2rem", padding: "0.35rem 0.95rem", fontSize: "0.82rem" }}
                onClick={() => void executeConfirmedMutation()}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
