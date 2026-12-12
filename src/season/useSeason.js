import { useSyncExternalStore } from 'react';
import { getActiveSeason, subscribeSeason } from './seasonStore.js';

// الموسم الدراسي النشط (يعيد الرسم عند تغييره)
export function useActiveSeason() {
  return useSyncExternalStore(subscribeSeason, getActiveSeason, getActiveSeason);
}
