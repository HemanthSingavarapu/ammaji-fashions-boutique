import { useEffect, useRef } from 'react';
import api from '../services/api';

const listeners = new Set();
let sharedSource = null;
let lastKnownVersion = null;
let fallbackInterval = null;
let connectTimeout = null;

function dispatchUpdate(topic, version) {
  if (typeof version === 'number') {
    if (lastKnownVersion !== null && version <= lastKnownVersion && topic === 'connected') {
      return;
    }
    lastKnownVersion = version;
  }

  listeners.forEach((listener) => {
    if (
      topic === 'connected' ||
      topic === 'sync' ||
      !listener.topics ||
      listener.topics.includes(topic)
    ) {
      listener.callback(topic);
    }
  });
}

function checkVersionFallback() {
  if (sharedSource && sharedSource.readyState === 1) {
    return;
  }
  api
    .get('/sync-version')
    .then((res) => {
      const serverVer = res.data?.version;
      if (typeof serverVer === 'number') {
        if (lastKnownVersion === null) {
          lastKnownVersion = serverVer;
        } else if (serverVer !== lastKnownVersion) {
          lastKnownVersion = serverVer;
          dispatchUpdate('sync', serverVer);
        }
      }
    })
    .catch(() => {});
}

function ensureConnection() {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  if (sharedSource && sharedSource.readyState !== 2) return;

  const baseUrl = (api.defaults.baseURL || '').replace(/\/$/, '');
  const eventsUrl = `${baseUrl}/events`;

  try {
    sharedSource = new EventSource(eventsUrl);
    sharedSource.addEventListener('storefront_update', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data.topic === 'connected') {
          if (lastKnownVersion === null) {
            lastKnownVersion = data.version;
          } else if (data.version !== lastKnownVersion) {
            dispatchUpdate('sync', data.version);
          }
          return;
        }
        dispatchUpdate(data.topic, data.version);
      } catch {
        dispatchUpdate('sync');
      }
    });

    sharedSource.onerror = () => {
      if (sharedSource && sharedSource.readyState === 2) {
        sharedSource = null;
        clearTimeout(connectTimeout);
        connectTimeout = setTimeout(() => {
          if (listeners.size > 0) ensureConnection();
        }, 4000);
      }
    };
  } catch {
    sharedSource = null;
  }

  if (!fallbackInterval) {
    fallbackInterval = setInterval(checkVersionFallback, 8000);
  }
}

function cleanupIfIdle() {
  if (listeners.size > 0) return;
  if (sharedSource) {
    sharedSource.close();
    sharedSource = null;
  }
  if (fallbackInterval) {
    clearInterval(fallbackInterval);
    fallbackInterval = null;
  }
  if (connectTimeout) {
    clearTimeout(connectTimeout);
    connectTimeout = null;
  }
}

/**
 * Subscribes a storefront component to immediate real-time backend updates via SSE
 * (with automatic focus/visibility refresh & version polling fallback).
 */
export function useStorefrontSync(topics, onUpdate) {
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;
  const topicKey = Array.isArray(topics) ? topics.join(',') : '';

  useEffect(() => {
    const entry = {
      topics: topicKey ? topicKey.split(',') : null,
      callback: (topic) => callbackRef.current(topic),
    };
    listeners.add(entry);
    ensureConnection();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        callbackRef.current('focus');
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      listeners.delete(entry);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      cleanupIfIdle();
    };
  }, [topicKey]);
}
