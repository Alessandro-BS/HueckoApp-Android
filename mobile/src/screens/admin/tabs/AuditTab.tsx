import type { AuditEntry } from '@hueckoapp/shared';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState, HueckoCard, LoadState } from '../../../components';
import { useAdminAudit } from '../../../hooks/useAdminLists';
import { useRefreshErrorToast } from '../../../hooks/useRefreshErrorToast';
import { useRefreshOnFocus } from '../../../hooks/useRefreshOnFocus';
import { colors, typography } from '../../../theme';
import { AUDIT_ACTION_LABEL, AUDIT_FILTER_OPTIONS, auditAuthor, auditReason, auditTarget } from '../../../utils/admin';
import { formatDateTime } from '../../../utils/days';
import { FilterChips } from '../FilterChips';
import { Pager } from '../Pager';

function AuditRow({ entry }: { entry: AuditEntry }) {
  const reason = auditReason(entry);
  return (
    <HueckoCard>
      <View style={styles.body}>
        <Text style={[typography.titleMedium, { color: colors.onSurface }]}>{AUDIT_ACTION_LABEL[entry.action]}</Text>
        <Text style={[typography.bodyMedium, { color: colors.onSurface }]}>{auditTarget(entry)}</Text>
        {reason ? <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{`Motivo: ${reason}`}</Text> : null}
        <Text style={[typography.labelSmall, { color: colors.onSurfaceVariant }]}>
          {`${auditAuthor(entry)} · ${formatDateTime(new Date(entry.createdAt))}`}
        </Text>
      </View>
    </HueckoCard>
  );
}

const Separator = () => <View style={styles.separator} />;

// «Registro»: cada acción de administración, la más reciente primero (también las hechas desde la consola), con chips
// para ver solo un tipo de acción (?action= de GET /admin/audit).
export function AuditTab() {
  const list = useAdminAudit();
  useRefreshOnFocus(list.reload);
  useRefreshErrorToast(list.error, list.loaded, list.failedLoads);
  const showList = list.loaded && list.items.length > 0;

  return (
    <FlatList
      testID="audit-list"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      data={showList ? list.items : []}
      keyExtractor={(entry) => entry.id}
      renderItem={({ item }) => <AuditRow entry={item} />}
      ItemSeparatorComponent={Separator}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} colors={[colors.primary]} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <FilterChips options={AUDIT_FILTER_OPTIONS} value={list.filter} onChange={list.applyFilter} />
        </View>
      }
      ListEmptyComponent={
        <LoadState loading={list.loading} error={list.error} hasData={list.loaded} onRetry={() => void list.reload()}>
          <EmptyState
            icon="history"
            title="Registro vacío"
            description={list.filter ? 'No hay acciones de este tipo.' : 'Todavía no hay acciones registradas.'}
          />
        </LoadState>
      }
      ListFooterComponent={
        list.loaded ? (
          <View style={styles.footer}>
            <Pager page={list.page} pageCount={list.pageCount} hasPrev={list.hasPrev} hasNext={list.hasNext} onPrev={list.prevPage} onNext={list.nextPage} />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16 },
  header: { marginBottom: 12 },
  separator: { height: 8 },
  footer: { marginTop: 12 },
  body: { gap: 4 },
});
