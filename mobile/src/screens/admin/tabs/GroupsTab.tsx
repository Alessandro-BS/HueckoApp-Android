import type { AdminGroupSummary } from '@hueckoapp/shared';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState, HueckoCard, LoadState } from '../../../components';
import { useAdminGroups } from '../../../hooks/useAdminLists';
import { useRefreshErrorToast } from '../../../hooks/useRefreshErrorToast';
import { useRefreshOnFocus } from '../../../hooks/useRefreshOnFocus';
import { colors, typography } from '../../../theme';
import { countLabel, organizersLabel } from '../../../utils/admin';
import { memberCountLabel } from '../../../utils/groups';
import { Pager } from '../Pager';
import { SearchRow } from '../SearchRow';

function GroupRow({ group, onPress }: { group: AdminGroupSummary; onPress: () => void }) {
  return (
    <HueckoCard onPress={onPress}>
      <View style={styles.body}>
        <Text style={[typography.titleMedium, { color: colors.onSurface }]}>{group.name}</Text>
        <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>
          {`${memberCountLabel(group.memberCount)} · ${countLabel(group.proposalCount, 'propuesta', 'propuestas')}`}
        </Text>
        <Text style={[typography.labelSmall, { color: colors.onSurfaceVariant }]}>
          {organizersLabel(group.organizers)}
        </Text>
      </View>
    </HueckoCard>
  );
}

// «Grupos»: todos los grupos de la app (sin ser miembro); el detalle permite borrar y moderar propuestas.
export function GroupsTab({ onOpen }: { onOpen: (group: AdminGroupSummary) => void }) {
  const list = useAdminGroups();
  useRefreshOnFocus(list.reload); // al volver de borrar un grupo, ya no aparece
  useRefreshErrorToast(list.error, list.loaded, list.failedLoads);
  const [text, setText] = useState('');

  const showList = list.loaded && list.items.length > 0;

  return (
    <FlatList
      testID="groups-list"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      data={showList ? list.items : []}
      keyExtractor={(group) => group.id}
      renderItem={({ item }) => <GroupRow group={item} onPress={() => onOpen(item)} />}
      ItemSeparatorComponent={Separator}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} colors={[colors.primary]} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <SearchRow
            value={text}
            onChangeText={setText}
            onSearch={() => list.applySearch(text)}
            placeholder="Nombre o código"
            accessibilityLabel="Buscar grupos"
          />
          {showList ? (
            <Text style={[typography.labelMedium, { color: colors.onSurfaceVariant }]}>{countLabel(list.total, 'grupo', 'grupos')}</Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <LoadState loading={list.loading} error={list.error} hasData={list.loaded} onRetry={() => void list.reload()}>
          <EmptyState
            icon="group-off"
            title="Sin resultados"
            description={list.search ? `Ningún grupo coincide con «${list.search}».` : 'Todavía no hay grupos.'}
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
  body: { gap: 4 },
});
