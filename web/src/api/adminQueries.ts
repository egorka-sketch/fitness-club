import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cancelSession, createSession } from './sessions'

/*
 * Хуки администратора. У него два действия: добавить занятие и отменить занятие.
 * После любого из них расписание помечается устаревшим и перезагружается само.
 */

function useRefreshSessions() {
  const queryClient = useQueryClient()
  return () => void queryClient.invalidateQueries({ queryKey: ['sessions'] })
}

export function useCreateSession() {
  return useMutation({ mutationFn: createSession, onSuccess: useRefreshSessions() })
}

export function useCancelSession() {
  return useMutation({ mutationFn: cancelSession, onSuccess: useRefreshSessions() })
}
