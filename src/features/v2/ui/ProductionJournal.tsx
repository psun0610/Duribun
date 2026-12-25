'use client'

import { signOut } from '@/features/auth/actions'
import { locateV2, runV2, searchV2 } from '../actions'
import { uploadV2 } from '../upload'
import { Journal } from './Journal'
import type { Entry } from './types/ui.types'

const api = { run: runV2, search: searchV2, locate: locateV2, upload: uploadV2, logout: signOut }

export const ProductionJournal = (initialRoute: Entry) =>
    <Journal api={api} initialRoute={initialRoute} />
