import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { TransactionSheet } from '@/features/transactions/TransactionSheet'
import type { Transaction } from '@/types/domain'

type OpenArgs = { edit?: Transaction; accountId?: string } | undefined
const Ctx = createContext<(args?: OpenArgs) => void>(() => {})

/** Lets any screen open the quick-add / edit sheet. */
export function TransactionSheetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; args?: OpenArgs; key: number }>({ open: false, key: 0 })
  const open = useCallback((args?: OpenArgs) => setState((s) => ({ open: true, args, key: s.key + 1 })), [])
  return (
    <Ctx.Provider value={open}>
      {children}
      <TransactionSheet
        key={state.key}
        open={state.open}
        onOpenChange={(o) => setState((s) => ({ ...s, open: o }))}
        edit={state.args?.edit}
        defaultAccountId={state.args?.accountId}
      />
    </Ctx.Provider>
  )
}

export const useOpenTransactionSheet = () => useContext(Ctx)
