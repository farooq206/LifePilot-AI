import { useCallback, useContext, useEffect, useRef } from 'react';
import { WorkspaceContext } from './workspaceContextValue';

const EMPTY_LIST = [];

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside WorkspaceProvider.');
  return context;
}

export function useWorkspaceCollection(type) {
  const workspace = useWorkspace();
  const items = workspace[type] ?? EMPTY_LIST;
  const itemsRef = useRef(items);
  const queueRef = useRef(Promise.resolve());
  const versionRef = useRef(0);
  const { replaceItems, refreshWorkspace } = workspace;

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const setItems = useCallback(nextOrUpdater => {
    const next = typeof nextOrUpdater === 'function'
      ? nextOrUpdater(itemsRef.current)
      : nextOrUpdater;
    itemsRef.current = next;
    const version = ++versionRef.current;
    const pending = queueRef.current
      .catch(() => {})
      .then(() => replaceItems(type, next));
    queueRef.current = pending;
    pending.then(saved => {
      if (version === versionRef.current) itemsRef.current = saved;
    }).catch(() => {
      if (version === versionRef.current) refreshWorkspace().catch(() => {});
    });
  }, [type, replaceItems, refreshWorkspace]);

  return [items, setItems];
}
