import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, firebaseConfigured } from '../lib/firebase.js';
import { apiRequest } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const checkedUid = useRef(null);
  const registering = useRef(false);
  const signInPending = useRef(false);

  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      return undefined;
    }
    return onAuthStateChanged(auth, async (currentUser) => {
      if (registering.current) {
        checkedUid.current = null;
        setUser(null);
        setProfile(null);
        setProfileError('');
        setLoading(false);
        return;
      }
      if (!currentUser) {
        checkedUid.current = null;
        setUser(null);
        setProfile(null);
        setProfileError('');
        setLoading(false);
        return;
      }
      if (signInPending.current) return;
      if (checkedUid.current === currentUser.uid) return;
      checkedUid.current = currentUser.uid;
      setUser(currentUser);
      setProfile(null);
      setProfileError('');
      try {
        const result = await apiRequest('/auth/me');
        setProfile(result.user);
      } catch (error) {
        checkedUid.current = null;
        await signOut(auth);
        setUser(null);
        setProfile(null);
        setProfileError(error.message);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const value = {
    user,
    profile,
    loading,
    profileError,
    signIn: async (email, password, role) => {
      signInPending.current = true;
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const result = await apiRequest(`/auth/me?role=${encodeURIComponent(role)}`);
        checkedUid.current = credential.user.uid;
        setUser(credential.user);
        setProfile(result.user);
        setProfileError('');
        return result.user;
      } catch (error) {
        await signOut(auth);
        checkedUid.current = null;
        setUser(null);
        setProfile(null);
        throw error;
      } finally {
        signInPending.current = false;
      }
    },
    signUp: async (email, password) => {
      registering.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await signOut(auth);
        return credential;
      } finally {
        registering.current = false;
      }
    },
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth)
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
