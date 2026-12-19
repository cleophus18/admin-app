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
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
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
