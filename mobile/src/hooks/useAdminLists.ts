import { listAdminGroups, listAdminUsers, listAudit } from '../api/admin';
import { usePagedList } from './usePagedList';

// El registro no tiene búsqueda: solo páginas y el filtro por acción.
const fetchAudit = (_search: string, page: number, action?: string) => (action === undefined ? listAudit(page) : listAudit(page, action));

export const useAdminUsers = () => usePagedList(listAdminUsers);
export const useAdminGroups = () => usePagedList(listAdminGroups);
export const useAdminAudit = () => usePagedList(fetchAudit);
