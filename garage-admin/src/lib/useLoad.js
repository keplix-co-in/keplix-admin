import { useEffect, useState } from 'react'
import { api } from './api'

/** Loads one address. While a newer one is loading the old data is kept only if the address is the same (a refresh). */
export function useLoad(path) {
  const [n, setN] = useState(0)
  const [got, setGot] = useState({ path: null, n: -1 })
  useEffect(() => {
    let on = true
    api(path).then(
      (data) => on && setGot({ path, n, data }),
      (error) => on && setGot({ path, n, error }),
    )
    return () => { on = false }
  }, [path, n])
  const same = got.path === path
  return { data: same ? got.data : undefined, error: same && got.n === n ? got.error : undefined, loading: !same || got.n !== n, reload: () => setN((x) => x + 1) }
}
