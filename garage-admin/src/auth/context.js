import { createContext, use } from 'react'

export const AuthContext = createContext(null)
export const useAuth = () => use(AuthContext)
export const useCan = (perm) => useAuth().me?.permissions.includes(perm) ?? false
