import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import type { Caso } from "@/lib/lexia-data";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";

export interface SavedDemoRequest {
  id: string;
  ownerId: string;
  nombre: string;
  estudio: string;
  email: string;
  mensaje: string;
  status: "pendiente" | "revisado";
}

export interface NewCaseInput {
  materia: string;
  titulo: string;
  sede: string;
  estado: string;
  plazo: string;
  vence: string;
  riesgo: "Alto" | "Medio" | "Bajo";
  avance: number;
  ia: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeText(value: string, maxLength: number, fallback = "-"): string {
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : fallback;
}

function makeDocId(prefix: string, maxLength: number): string {
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const raw = `${prefix}-${suffix}`.replace(/[^a-zA-Z0-9_-]/g, "");
  const id = raw.slice(0, maxLength);
  return VALID_ID_REGEX.test(id) ? id : `${prefix}-${Date.now()}`;
}

const inFlightProfileSync = new Map<string, Promise<void>>();

export function ensureUserProfile(user: User): Promise<void> {
  const existingPromise = inFlightProfileSync.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncPromise = (async () => {
    const path = `users/${user.uid}`;
    const ref = doc(db, "users", user.uid);
    const displayName = sanitizeText(
      user.displayName || user.email?.split("@")[0] || "Operador Jurídico",
      120,
      "Operador Jurídico",
    );

    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (!snap.exists()) {
      try {
        await setDoc(ref, {
          uid: user.uid,
          displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return;
    }

    const existingData = snap.data();
    if (existingData?.displayName !== displayName) {
      try {
        await updateDoc(ref, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  })().finally(() => {
    inFlightProfileSync.delete(user.uid);
  });

  inFlightProfileSync.set(user.uid, syncPromise);
  return syncPromise;
}

export function subscribeUserCases(
  uid: string,
  onData: (cases: Caso[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = `users/${uid}/cases`;
  const q = query(collection(db, "users", uid, "cases"), where("ownerId", "==", uid), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Caso[] = snapshot.docs.map((d) => {
        const data = d.data();
        const riesgo =
          data.riesgo === "Alto" || data.riesgo === "Medio" || data.riesgo === "Bajo"
            ? data.riesgo
            : "Medio";
        const hitos = Array.isArray(data.hitos)
          ? data.hitos
              .slice(0, 10)
              .filter(
                (h): h is { t: string; d: string } =>
                  Boolean(h) &&
                  typeof h === "object" &&
                  typeof (h as { t?: unknown }).t === "string" &&
                  typeof (h as { d?: unknown }).d === "string",
              )
          : [];
        return {
          id: String(data.id ?? d.id),
          materia: String(data.materia ?? "Civil"),
          titulo: String(data.titulo ?? "Expediente"),
          sede: String(data.sede ?? "Asunción"),
          estado: String(data.estado ?? "En trámite"),
          plazo: String(data.plazo ?? "Sin vencimiento"),
          vence: String(data.vence ?? "Por definir"),
          riesgo,
          avance:
            typeof data.avance === "number"
              ? Math.max(0, Math.min(100, Math.round(data.avance)))
              : 0,
          ia: String(data.ia ?? ""),
          hitos,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (handled) {
        onError?.(handled);
      }
    },
  );
}

export async function createUserCase(user: User, input: NewCaseInput): Promise<string> {
  await ensureUserProfile(user);
  const caseId = makeDocId("CASE", 40);
  const path = `users/${user.uid}/cases/${caseId}`;
  const todayLabel = new Date().toLocaleDateString("es-PY", {
    day: "2-digit",
    month: "short",
  });
  const payload = {
    id: caseId,
    ownerId: user.uid,
    materia: sanitizeText(input.materia, 40, "Civil"),
    titulo: sanitizeText(input.titulo, 140, "Nuevo expediente"),
    sede: sanitizeText(input.sede, 140, "1ª Instancia · Asunción"),
    estado: sanitizeText(input.estado, 60, "En trámite"),
    plazo: sanitizeText(input.plazo, 60, "5 días hábiles"),
    vence: sanitizeText(input.vence, 40, "Por definir"),
    riesgo: input.riesgo,
    avance: Math.max(0, Math.min(100, Math.round(input.avance))),
    ia: sanitizeText(
      input.ia,
      1000,
      "Expediente registrado en su mesa privada. Revisión obligatoria por un abogado matriculado.",
    ),
    hitos: [
      {
        t: sanitizeText(todayLabel, 40, "Hoy"),
        d: sanitizeText(input.estado, 140, "Ingreso en mesa de trabajo"),
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "users", user.uid, "cases", caseId), payload);
    return caseId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserCaseProgress(
  uid: string,
  caseId: string,
  estado: string,
  avance: number,
): Promise<void> {
  const path = `users/${uid}/cases/${caseId}`;
  try {
    await updateDoc(doc(db, "users", uid, "cases", caseId), {
      estado: sanitizeText(estado, 60, "En trámite"),
      avance: Math.max(0, Math.min(100, Math.round(avance))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserCase(uid: string, caseId: string): Promise<void> {
  const path = `users/${uid}/cases/${caseId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "cases", caseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDemoRequest(
  user: User,
  input: { nombre: string; estudio: string; email: string; mensaje: string },
): Promise<SavedDemoRequest> {
  await ensureUserProfile(user);
  const requestId = makeDocId("REQ", 64);
  const path = `users/${user.uid}/demoRequests/${requestId}`;
  const nombre = sanitizeText(input.nombre, 120);
  const estudio = sanitizeText(input.estudio, 140);
  const email = sanitizeText(input.email, 180);
  const mensaje = sanitizeText(input.mensaje, 1500);

  try {
    await setDoc(doc(db, "users", user.uid, "demoRequests", requestId), {
      id: requestId,
      ownerId: user.uid,
      nombre,
      estudio,
      email,
      mensaje,
      status: "pendiente",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: requestId,
      ownerId: user.uid,
      nombre,
      estudio,
      email,
      mensaje,
      status: "pendiente",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserDemoRequests(uid: string): Promise<SavedDemoRequest[]> {
  const path = `users/${uid}/demoRequests`;
  try {
    const q = query(
      collection(db, "users", uid, "demoRequests"),
      where("ownerId", "==", uid),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        nombre: String(data.nombre ?? ""),
        estudio: String(data.estudio ?? ""),
        email: String(data.email ?? ""),
        mensaje: String(data.mensaje ?? ""),
        status: data.status === "revisado" ? "revisado" : "pendiente",
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
