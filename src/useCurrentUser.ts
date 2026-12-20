import { onAuthStateChanged } from "firebase/auth"
import { useEffect, useState } from "react"
import { auth } from "./firebase"

export const useCurrentUser = (): [string | undefined, boolean] => {
  const [currentUser, setCurrentUser] = useState<string | undefined>(
    auth.currentUser?.uid,
  )
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    auth.authStateReady().then(() => {
      setCurrentUser(auth.currentUser?.uid)
      setLoading(false)
    })
    return onAuthStateChanged(auth, (user) => setCurrentUser(user?.uid))
  }, [])

  return [currentUser, loading]
}
