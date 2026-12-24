import { useContext } from 'react'
import { ConfirmContext } from './confirm-context'

// `const confirm = useConfirm()` then `if (await confirm({ title, yes })) doIt()`.
const useConfirm = () => useContext(ConfirmContext)

export default useConfirm
