
import {
  useCallback,
  useEffect,
  useState,
  useRef,
} from 'react';

import { useAuth } from './useAuth';
import { WorkspaceContext } from './workspaceContextValue';
import { apiRequest } from '../utils/api';

const EMPTY_WORKSPACE = {
  tasks: [],
  events: [],
  approvals: [],
  drafts: [],
  activity: [],
};

const WORKSPACE_TYPES = Object.keys(EMPTY_WORKSPACE);

export function WorkspaceProvider({ children }) {
  const { user, loading: authLoading } = useAuth();

  const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState(null);
  const userRef = useRef(user);
  const userId = user?.id ?? null;

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshWorkspace = useCallback(async () => {
    const ownerId = userId;

    if (!ownerId) {
      setWorkspace(EMPTY_WORKSPACE);
      setWorkspaceOwnerId(null);
      return;
    }

    setError(null);
    const results = await Promise.all(
      WORKSPACE_TYPES.map(async (type) => {
        const response = await apiRequest(`/workspace/${type}`);
        return [type, response.items || []];
      })
    );

    if (userRef.current?.id === ownerId) {
      setWorkspace(Object.fromEntries(results));
      setWorkspaceOwnerId(ownerId);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      if (authLoading) return;

      if (!userId) {
        setWorkspace(EMPTY_WORKSPACE);
        setWorkspaceOwnerId(null);
        setLoading(false);
        setError(null);
        return;
      }

      const ownerId = userId;
      setWorkspace(EMPTY_WORKSPACE);
      setWorkspaceOwnerId(null);
      setLoading(true);
      setError(null);

      try {
        await refreshWorkspace();
      } catch (err) {
        if (active && userRef.current?.id === ownerId) {
          setError(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadWorkspace();

    return () => {
      active = false;
    };
  }, [userId, authLoading, refreshWorkspace]);

  const createItem = useCallback(async (type, data) => {
    if (!WORKSPACE_TYPES.includes(type)) {
      throw new Error('Invalid workspace type.');
    }

    const ownerId = userRef.current?.id;
    if (!ownerId) throw new Error('Sign in to update your workspace.');
    const response = await apiRequest(`/workspace/${type}`, {
      method: 'POST',
      body: { data },
    });

    const item = response.item;
    if (userRef.current?.id === ownerId) {
      setWorkspace((previous) => ({ ...previous, [type]: [item, ...previous[type]] }));
      setWorkspaceOwnerId(ownerId);
    }

    return item;
  }, []);

  const updateItem = useCallback(async (type, id, data) => {
    if (!WORKSPACE_TYPES.includes(type)) {
      throw new Error('Invalid workspace type.');
    }

    const ownerId = userRef.current?.id;
    if (!ownerId) throw new Error('Sign in to update your workspace.');
    const response = await apiRequest(
      `/workspace/${type}/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: { data },
      }
    );

    const item = response.item;

    if (userRef.current?.id === ownerId) {
      setWorkspace((previous) => ({
        ...previous,
        [type]: previous[type].map((entry) => entry.id === id ? item : entry),
      }));
      setWorkspaceOwnerId(ownerId);
    }

    return item;
  }, []);

  const replaceItems = useCallback(async (type, items) => {
    if (!WORKSPACE_TYPES.includes(type) || !Array.isArray(items)) {
      throw new Error('Invalid workspace collection.');
    }
    const ownerId = userRef.current?.id;
    if (!ownerId) throw new Error('Sign in to update your workspace.');
    try {
      const response = await apiRequest(`/workspace/${type}`, {
        method: 'PUT',
        body: { items },
      });
      if (userRef.current?.id === ownerId) {
        setWorkspace(previous => ({ ...previous, [type]: response.items }));
        setWorkspaceOwnerId(ownerId);
        setError(null);
      }
      return response.items;
    } catch (requestError) {
      if (userRef.current?.id === ownerId) setError(requestError.message);
      throw requestError;
    }
  }, []);

  const deleteItem = useCallback(async (type, id) => {
    if (!WORKSPACE_TYPES.includes(type)) {
      throw new Error('Invalid workspace type.');
    }

    const ownerId = userRef.current?.id;
    if (!ownerId) throw new Error('Sign in to update your workspace.');
    await apiRequest(
      `/workspace/${type}/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );

    if (userRef.current?.id === ownerId) {
      setWorkspace((previous) => ({
        ...previous,
        [type]: previous[type].filter((entry) => entry.id !== id),
      }));
    }
  }, []);

  const clearItems = useCallback(async (type) => {
    if (!WORKSPACE_TYPES.includes(type)) {
      throw new Error('Invalid workspace type.');
    }

    const ownerId = userRef.current?.id;
    if (!ownerId) throw new Error('Sign in to update your workspace.');
    await apiRequest(`/workspace/${type}`, { method: 'DELETE' });

    if (userRef.current?.id === ownerId) {
      setWorkspace((previous) => ({ ...previous, [type]: [] }));
    }
  }, []);

  const logActivity = useCallback(async (
    action,
    category,
    details = ''
  ) => {
    return createItem('activity', {
      action,
      category,
      details,
      timestamp: new Date().toISOString(),
    });
  }, [createItem]);

  const visibleWorkspace = workspaceOwnerId === userId && userId
    ? workspace
    : EMPTY_WORKSPACE;

  return (
    <WorkspaceContext.Provider
      value={{
        ...visibleWorkspace,
        loading,
        error,
        refreshWorkspace,
        createItem,
        updateItem,
        replaceItems,
        deleteItem,
        clearItems,
        logActivity,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
