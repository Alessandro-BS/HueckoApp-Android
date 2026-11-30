import type { Group, GroupSummary } from '@hueckoapp/shared';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState, ExtendedFab, FAB_CLEARANCE, HueckoCard, LoadState, SecondaryButton, TextField } from '../../components';
import { useFabExtended } from '../../hooks/useFabExtended';
import { useGroups } from '../../hooks/useGroups';
import { useRefreshOnFocus } from '../../hooks/useRefreshOnFocus';
import type { TabScreen } from '../../navigation/types';
import { categoryColorFor, colors, typography } from '../../theme';
import { filterGroups, memberCountLabel } from '../../utils/groups';
import { showToast } from '../../utils/toast';
import { CreateGroupDialog, JoinGroupDialog } from './GroupDialogs';

type OpenDialog = 'create' | 'join' | null;

const Separator = () => <View style={styles.separator} />;

function GroupCard({ group, onPress }: { group: GroupSummary; onPress: () => void }) {
  return (
    <HueckoCard onPress={onPress} padding={0}>
      <View style={[styles.banner, { backgroundColor: categoryColorFor(group.name) }]}>
        <Text style={[typography.displaySmall, styles.initial]}>{group.name.trim().charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={[typography.titleMedium, { color: colors.onSurface }]}>{group.name}</Text>
        {group.description ? (
          <Text numberOfLines={2} style={[typography.bodySmall, styles.description]}>
            {group.description}
          </Text>
        ) : null}
        <Text style={[typography.labelSmall, styles.count]}>{memberCountLabel(group.memberCount)}</Text>
      </View>
    </HueckoCard>
  );
}

export function GroupListScreen({ navigation }: TabScreen<'Groups'>) {
  const { groups, loaded, loading, refreshing, error, reload, create, join } = useGroups();
  useRefreshOnFocus(reload);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [query, setQuery] = useState('');
  const fab = useFabExtended();
  const visible = filterGroups(groups, query);
  const close = () => setDialog(null);

  const onCreated = (group: Group) => {
    close();
    showToast(`Grupo «${group.name}» creado.`);
  };
  const onJoined = (group: Group) => {
    close();
    showToast(`Te uniste a «${group.name}».`);
  };

  // Lo que va encima o en lugar de las tarjetas: carga/error (LoadState con su ActivityIndicator), lista vacía o
  // ningún resultado del filtro. Se pasa como elemento (no como función) para que el buscador no pierda el foco.
  const empty = (
    <LoadState loading={loading} error={error} hasData={loaded} onRetry={() => void reload()}>
      {groups.length === 0 ? (
        <EmptyState
          title="Aún no tienes ningún grupo"
          description="Crea uno para invitar a tus compañeros, o únete con el código que te hayan pasado."
          icon="groups"
          actionLabel="Crear mi primer grupo"
          onAction={() => setDialog('create')}
        />
      ) : (
        <EmptyState icon="search-off" title="Sin resultados" description={`Ningún grupo coincide con «${query.trim()}».`} />
      )}
    </LoadState>
  );

  return (
    <View style={styles.flex}>
      <FlatList
        testID="groups-list"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        data={loaded ? visible : []}
        keyExtractor={(group) => group.id}
        renderItem={({ item }) => (
          <GroupCard group={item} onPress={() => navigation.navigate('GroupDetail', { groupId: item.id, name: item.name })} />
        )}
        ItemSeparatorComponent={Separator}
        keyboardShouldPersistTaps="handled"
        onScroll={fab.onScroll}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} colors={[colors.primary]} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[typography.headlineLarge, { color: colors.onSurface }]}>Mis grupos</Text>
            <Text style={[typography.bodyMedium, styles.subtitle]}>
              Consulta a quién tienes en cada grupo y en qué franjas coincidís todos.
            </Text>
            <SecondaryButton title="Unirme" icon="vpn-key" style={styles.join} onPress={() => setDialog('join')} />
            <View style={styles.actions}>
              <SecondaryButton title="Escanear QR" icon="qr-code-scanner" style={styles.flex} onPress={() => navigation.navigate('ScanInviteQr')} />
              <SecondaryButton title="Acercar celular" icon="nfc" style={styles.flex} onPress={() => navigation.navigate('ProximityJoin')} />
            </View>
            {groups.length > 0 ? (
              <TextField
                accessibilityLabel="Buscar en mis grupos"
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar por nombre o descripción"
                leadingIcon="search"
                autoCapitalize="none"
                returnKeyType="search"
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={empty}
      />
      <ExtendedFab icon="group-add" label="Crear grupo" extended={fab.extended} onPress={() => setDialog('create')} />
      {dialog === 'create' ? <CreateGroupDialog submit={create} onDone={onCreated} onDismiss={close} /> : null}
      {dialog === 'join' ? <JoinGroupDialog submit={join} onDone={onJoined} onDismiss={close} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: FAB_CLEARANCE },
  join: { marginTop: 4 },
  header: { gap: 12, marginBottom: 12 },
  separator: { height: 12 },
  subtitle: { color: colors.onSurfaceVariant, marginTop: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  banner: { height: 100, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF' },
  cardBody: { paddingHorizontal: 16, paddingVertical: 12 },
  description: { color: colors.onSurfaceVariant, marginTop: 4 },
  count: { color: colors.onSurfaceVariant, marginTop: 8 },
});
