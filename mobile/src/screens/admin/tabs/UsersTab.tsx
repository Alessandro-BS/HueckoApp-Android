import type { AdminUserSummary } from '@hueckoapp/shared';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, EmptyState, HueckoCard, LoadState } from '../../../components';
import { useAdminUsers } from '../../../hooks/useAdminLists';
import { useRefreshErrorToast } from '../../../hooks/useRefreshErrorToast';
import { useRefreshOnFocus } from '../../../hooks/useRefreshOnFocus';
import { categoryColorFor, colors, typography } from '../../../theme';
import { countLabel, ROLE_LABEL, STATUS_LABEL, USER_FILTER_OPTIONS } from '../../../utils/admin';
import { FilterChips } from '../FilterChips';
import { Pager } from '../Pager';
import { SearchRow } from '../SearchRow';

function UserRow({ user, onPress }: { user: AdminUserSummary; onPress: () => void }) {
  return (
    <HueckoCard onPress={onPress}>
      <View style={styles.row}>
        <Avatar name={user.name} color={categoryColorFor(user.name)} size={40} />
        <View style={styles.flex}>
          <Text style={[typography.titleMedium, { color: colors.onSurface }]}>{user.name}</Text>
          <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{user.email}</Text>
        </View>
        <View style={styles.badges}>
          {user.role === 'ADMIN' ? (
            <Badge text={ROLE_LABEL.ADMIN} containerColor={colors.primaryContainer} contentColor={colors.onPrimaryContainer} />
          ) : null}
          {user.status === 'SUSPENDED' ? (
            <Badge text={STATUS_LABEL.SUSPENDED} containerColor={colors.errorContainer} contentColor={colors.onErrorContainer} />
          ) : null}
        </View>
      </View>
    </HueckoCard>
  );
}

// «Usuarios»: todas las cuentas, las más nuevas primero, con chips para ver solo administradores o suspendidas;
// se abre el detalle para suspender o cambiar el rol.
export function UsersTab({ onOpen }: { onOpen: (user: AdminUserSummary) => void }) {
  const list = useAdminUsers();
  useRefreshOnFocus(list.reload); // al volver del detalle, con el estado nuevo
  useRefreshErrorToast(list.error, list.loaded, list.failedLoads);
  const [text, setText] = useState('');

  const showList = list.loaded && list.items.length > 0;

  return (
    <FlatList
      testID="users-list"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      data={showList ? list.items : []}
      keyExtractor={(user) => user.id}
      renderItem={({ item }) => <UserRow user={item} onPress={() => onOpen(item)} />}
      ItemSeparatorComponent={Separator}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} colors={[colors.primary]} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <SearchRow
            value={text}
            onChangeText={setText}
            onSearch={() => list.applySearch(text)}
            placeholder="Nombre o correo"
            accessibilityLabel="Buscar usuarios"
          />
          <FilterChips options={USER_FILTER_OPTIONS} value={list.filter} onChange={list.applyFilter} />
          {showList ? (
            <Text style={[typography.labelMedium, { color: colors.onSurfaceVariant }]}>{countLabel(list.total, 'cuenta', 'cuentas')}</Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <LoadState loading={list.loading} error={list.error} hasData={list.loaded} onRetry={() => void list.reload()}>
          <EmptyState
            icon="person-search"
            title="Sin resultados"
            description={
              list.search
                ? `Ninguna cuenta coincide con «${list.search}».`
                : list.filter
                  ? 'No hay cuentas con este filtro.'
                  : 'Todavía no hay cuentas.'
            }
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

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16 },
  header: { gap: 12, marginBottom: 12 },
  separator: { height: 8 },
  footer: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  badges: { gap: 4, alignItems: 'flex-end' },
});
