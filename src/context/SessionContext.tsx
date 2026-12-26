import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { getClient } from '../database/connection';
import { getNumberSetting } from '../repositories/SettingsRepository';
import { authenticate } from '../services/AuthService';
import { endSession, isSessionActive, startSession, touchSession } from '../services/SessionService';

// The seeded inspector. Real user selection can come later.
const DEFAULT_USER_ID = 1;
const TOUCH_THROTTLE_MS = 30_000;
const EXPIRY_CHECK_MS = 15_000;

type SessionContextValue = {
  sessionId: number | null;
  login: () => Promise<string | null>; // returns an error message, or null on success
  logout: () => void;
  touch: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sessionId, setSessionId] = useState<number | null>(null);
  // A ref mirrors the state so timers and callbacks always see the current value.
  const sessionRef = useRef<number | null>(null);
  const lastTouchRef = useRef(0);

  const setSession = (id: number | null) => {
    sessionRef.current = id;
    setSessionId(id);
  };

  const logout = useCallback(() => {
    const id = sessionRef.current;
    if (id !== null) endSession(getClient(), id);
    setSession(null);
  }, []);

  const login = useCallback(async (): Promise<string | null> => {
    const result = await authenticate();
    if (!result.ok) return result.reason;

    const db = getClient();
    const minutes = getNumberSetting(db, 'session_timeout_minutes');
    setSession(startSession(db, DEFAULT_USER_ID, minutes));
    lastTouchRef.current = Date.now();
    return null;
  }, []);

  const touch = useCallback(() => {
    const id = sessionRef.current;
    if (id === null) return;

    const now = Date.now();
    if (now - lastTouchRef.current < TOUCH_THROTTLE_MS) return;
    lastTouchRef.current = now;

    const db = getClient();
    touchSession(db, id, getNumberSetting(db, 'session_timeout_minutes'));
  }, []);

  // Enforce the timeout: check every 15 seconds, and again whenever the app returns to the foreground.
  useEffect(() => {
    const check = () => {
      const id = sessionRef.current;
      if (id !== null && !isSessionActive(getClient(), id)) {
        logout();
      }
    };

    const interval = setInterval(check, EXPIRY_CHECK_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [logout]);

  return (
    <SessionContext.Provider value={{ sessionId, login, logout, touch }}>
      <View style={{ flex: 1 }} onTouchStart={touch}>
        {children}
      </View>
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}