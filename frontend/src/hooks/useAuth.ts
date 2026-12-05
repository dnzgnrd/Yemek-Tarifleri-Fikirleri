import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMe,
  loginUser,
  logoutUser,
  registerUser,
  type AuthUser,
} from '@/lib/auth'

export const AUTH_QUERY_KEY = ['auth', 'me'] as const

export function useAuth() {
  const queryClient = useQueryClient()

  const meQuery = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchMe,
    staleTime: 60_000,
    retry: false,
  })

  const registerMutation = useMutation({
    mutationFn: ({
      username,
      password,
    }: {
      username: string
      password: string
    }) => registerUser(username, password),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user)
    },
  })

  const loginMutation = useMutation({
    mutationFn: ({
      username,
      password,
    }: {
      username: string
      password: string
    }) => loginUser(username, password),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user)
    },
  })

  const logoutMutation = useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null)
    },
  })

  return {
    user: (meQuery.data ?? null) as AuthUser | null,
    isLoading: meQuery.isLoading,
    isAuthenticated: Boolean(meQuery.data),
    register: registerMutation,
    login: loginMutation,
    logout: logoutMutation,
    refresh: () => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY }),
  }
}
