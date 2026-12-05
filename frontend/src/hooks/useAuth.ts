import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  deleteAccount,
  fetchMe,
  loginUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  updateEmail,
  type AuthUser,
} from '@/lib/auth'
import { clearAuthCaches } from '@/lib/registerPwa'

export const AUTH_QUERY_KEY = ['auth', 'me'] as const

function clearClientAuthState(
  queryClient: ReturnType<typeof useQueryClient>,
): void {
  queryClient.setQueryData(AUTH_QUERY_KEY, null)
  void queryClient.removeQueries({ queryKey: ['me'] })
  clearAuthCaches()
}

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
      email,
      password,
    }: {
      username: string
      email: string
      password: string
    }) => registerUser(username, email, password),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user)
      void queryClient.resetQueries({ queryKey: ['me', 'recipes'] })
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
      void queryClient.resetQueries({ queryKey: ['me', 'recipes'] })
    },
  })

  const logoutMutation = useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      clearClientAuthState(queryClient)
    },
  })

  const deleteAccountMutation = useMutation({
    mutationFn: (password: string) => deleteAccount(password),
    onSuccess: () => {
      clearClientAuthState(queryClient)
    },
  })

  const forgotPasswordMutation = useMutation({
    mutationFn: (email: string) => requestPasswordReset(email),
  })

  const resetPasswordMutation = useMutation({
    mutationFn: ({
      token,
      password,
    }: {
      token: string
      password: string
    }) => resetPassword(token, password),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user)
      void queryClient.resetQueries({ queryKey: ['me', 'recipes'] })
    },
  })

  const updateEmailMutation = useMutation({
    mutationFn: ({
      email,
      password,
    }: {
      email: string
      password: string
    }) => updateEmail(email, password),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user)
    },
  })

  return {
    user: (meQuery.data ?? null) as AuthUser | null,
    isLoading: meQuery.isLoading,
    isAuthenticated: Boolean(meQuery.data),
    register: registerMutation,
    login: loginMutation,
    logout: logoutMutation,
    deleteAccount: deleteAccountMutation,
    forgotPassword: forgotPasswordMutation,
    resetPassword: resetPasswordMutation,
    updateEmail: updateEmailMutation,
    refresh: () => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY }),
  }
}
