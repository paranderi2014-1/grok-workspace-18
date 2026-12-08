import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleAuthProvider } from "@/lib/firebase";
import { ensureUserProfile } from "@/lib/lexia-firestore";

let cachedAccessToken: string | null = null;
let isSigningIn = false;

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  workspaceAccessToken: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  clearWorkspaceToken: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceAccessToken, setWorkspaceAccessToken] = useState<string | null>(
    () => cachedAccessToken,
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        if (!isSigningIn && !cachedAccessToken) {
          setWorkspaceAccessToken(null);
        }
        void ensureUserProfile(nextUser).catch((err) => {
          console.error("Failed to sync user profile:", err);
        });
      } else {
        cachedAccessToken = null;
        setWorkspaceAccessToken(null);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    isSigningIn = true;
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;
      cachedAccessToken = token;
      setWorkspaceAccessToken(token);
      await ensureUserProfile(result.user);
      return result.user;
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo iniciar sesión.";
      setAuthError(message);
      return null;
    } finally {
      isSigningIn = false;
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      cachedAccessToken = null;
      setWorkspaceAccessToken(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo cerrar sesión.";
      setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearWorkspaceToken = useCallback(() => {
    cachedAccessToken = null;
    setWorkspaceAccessToken(null);
  }, []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      authBusy,
      authError,
      workspaceAccessToken,
      signInWithGoogle,
      signOutUser,
      clearWorkspaceToken,
    }),
    [
      user,
      authReady,
      authBusy,
      authError,
      workspaceAccessToken,
      signInWithGoogle,
      signOutUser,
      clearWorkspaceToken,
    ],
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebaseAuth(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error("useFirebaseAuth must be used inside FirebaseProvider");
  }
  return ctx;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class FirebaseErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown) {
    console.error("LexIA workspace boundary caught error:", error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="panel" role="alert" style={{ margin: "1.5rem auto", maxWidth: 680 }}>
          <p className="meta">Mesa de trabajo</p>
          <p style={{ marginTop: "0.5rem" }}>
            Ocurrió un inconveniente al sincronizar sus datos privados. Intente recargar la vista.
          </p>
          <button
            type="button"
            className="btn btn-gold"
            style={{ marginTop: "0.75rem" }}
            onClick={() => this.setState({ hasError: false })}
          >
            Reintentar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
