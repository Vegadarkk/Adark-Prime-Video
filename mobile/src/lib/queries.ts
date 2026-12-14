import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { impact } from './haptics';
import { useClient } from './session';
import type { BaseItem } from './types';

/** Bibliothèques de l'utilisateur (Films, Séries, Animés…). */
export function useViews() {
  const c = useClient();
  return useQuery({
    queryKey: ['views', c.userId],
    queryFn: async () => (await c.views()).Items.filter((v) => v.CollectionType === 'movies' || v.CollectionType === 'tvshows'),
    staleTime: 10 * 60_000,
  });
}

export function useResume() {
  const c = useClient();
  return useQuery({ queryKey: ['resume', c.userId], queryFn: async () => (await c.resume(20)).Items });
}

export function useNextUp() {
  const c = useClient();
  return useQuery({ queryKey: ['nextup', c.userId], queryFn: async () => (await c.nextUp(20)).Items });
}

export function useLatest(parentId: string | undefined) {
  const c = useClient();
  return useQuery({
    queryKey: ['latest', c.userId, parentId],
    queryFn: () => c.latest(parentId, 24),
    enabled: !!parentId,
  });
}

export function useFavorites() {
  const c = useClient();
  return useQuery({
    queryKey: ['favorites', c.userId],
    queryFn: async () =>
      (
        await c.items({
          filters: 'IsFavorite',
          recursive: true,
          includeItemTypes: 'Movie,Series',
          sortBy: 'DatePlayed,DateCreated',
          sortOrder: 'Descending',
          limit: 100,
        })
      ).Items,
  });
}

/** Sélection mise en avant dans la grande bannière : récents avec image de fond et logo. */
export function useFeatured() {
  const c = useClient();
  return useQuery({
    queryKey: ['featured', c.userId],
    queryFn: async () => {
      const res = await c.items({
        recursive: true,
        includeItemTypes: 'Movie,Series',
        hasBackdrop: true,
        sortBy: 'Random',
        imageTypes: 'Backdrop',
        limit: 30,
        enableImageTypes: 'Primary,Backdrop,Logo,Thumb',
        imageTypeLimit: 1,
      });
      // Priorité aux titres qui ont un logo (rendu plus « affiche de cinéma »).
      const withLogo = res.Items.filter((i) => i.ImageTags?.Logo);
      const pool = withLogo.length >= 3 ? withLogo : res.Items;
      return pool.slice(0, 6);
    },
    staleTime: 30 * 60_000,
  });
}

export function useRecommendations() {
  const c = useClient();
  return useQuery({ queryKey: ['reco', c.userId], queryFn: () => c.recommendations(), staleTime: 15 * 60_000 });
}

export function useItem(id: string | undefined) {
  const c = useClient();
  return useQuery({ queryKey: ['item', c.userId, id], queryFn: () => c.item(id!), enabled: !!id });
}

export function useSeasons(seriesId: string | undefined) {
  const c = useClient();
  return useQuery({
    queryKey: ['seasons', c.userId, seriesId],
    queryFn: async () => (await c.seasons(seriesId!)).Items,
    enabled: !!seriesId,
  });
}

export function useEpisodes(seriesId: string | undefined, seasonId: string | undefined) {
  const c = useClient();
  return useQuery({
    queryKey: ['episodes', c.userId, seriesId, seasonId],
    queryFn: async () => (await c.episodes(seriesId!, seasonId)).Items,
    enabled: !!seriesId && !!seasonId,
  });
}

export function useSeriesNextUp(seriesId: string | undefined) {
  const c = useClient();
  return useQuery({
    queryKey: ['nextup', c.userId, seriesId],
    queryFn: async () => {
      const resume = await c.items({
        parentId: seriesId,
        recursive: true,
        includeItemTypes: 'Episode',
        filters: 'IsResumable',
        sortBy: 'DatePlayed',
        sortOrder: 'Descending',
        limit: 1,
      });
      if (resume.Items[0]) return resume.Items[0];
      const next = await c.nextUp(1, seriesId);
      return next.Items[0] ?? null;
    },
    enabled: !!seriesId,
  });
}

export function useSimilar(id: string | undefined) {
  const c = useClient();
  return useQuery({
    queryKey: ['similar', c.userId, id],
    queryFn: async () => (await c.similar(id!, 12)).Items,
    enabled: !!id,
    staleTime: 30 * 60_000,
  });
}

export function useGenres(parentId?: string) {
  const c = useClient();
  return useQuery({
    queryKey: ['genres', c.userId, parentId],
    queryFn: async () => (await c.genres(parentId)).Items,
    staleTime: 30 * 60_000,
  });
}

export function useSearch(term: string) {
  const c = useClient();
  const t = term.trim();
  return useQuery({
    queryKey: ['search', c.userId, t],
    queryFn: async () => (await c.search(t)).Items,
    enabled: t.length >= 2,
    placeholderData: (prev) => prev,
  });
}

/** Suggestions affichées quand la recherche est vide. */
export function useDiscover() {
  const c = useClient();
  return useQuery({
    queryKey: ['discover', c.userId],
    queryFn: async () =>
      (await c.items({ recursive: true, includeItemTypes: 'Movie,Series', sortBy: 'Random', limit: 18 })).Items,
    staleTime: 10 * 60_000,
  });
}

export type LibrarySort = 'DateCreated' | 'SortName' | 'ProductionYear' | 'CommunityRating';

export function useLibrary(parentId: string | undefined, sort: LibrarySort, genre?: string) {
  const c = useClient();
  const pageSize = 60;
  return useInfiniteQuery({
    queryKey: ['library', c.userId, parentId, sort, genre],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      c.items({
        parentId,
        recursive: true,
        includeItemTypes: 'Movie,Series',
        sortBy: sort === 'SortName' ? 'SortName' : `${sort},SortName`,
        sortOrder: sort === 'SortName' ? 'Ascending' : 'Descending',
        genres: genre,
        startIndex: pageParam,
        limit: pageSize,
      }),
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.Items.length, 0);
      return loaded < last.TotalRecordCount ? loaded : undefined;
    },
    enabled: !!parentId,
  });
}

/** Ajoute / retire de Ma liste avec mise à jour instantanée de l'interface. */
export function useToggleFavorite() {
  const c = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ item, favorite }: { item: BaseItem; favorite: boolean }) => c.setFavorite(item.Id, favorite),
    onMutate: async ({ item, favorite }) => {
      impact();
      qc.setQueryData<BaseItem>(['item', c.userId, item.Id], (old) =>
        old ? { ...old, UserData: { ...old.UserData, IsFavorite: favorite } } : old,
      );
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['favorites', c.userId] });
    },
  });
}

export function useTogglePlayed() {
  const c = useClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ item, played }: { item: BaseItem; played: boolean }) => c.setPlayed(item.Id, played),
    onMutate: ({ item, played }) => {
      impact();
      qc.setQueryData<BaseItem>(['item', c.userId, item.Id], (old) =>
        old ? { ...old, UserData: { ...old.UserData, Played: played, PlaybackPositionTicks: 0 } } : old,
      );
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['resume', c.userId] });
      qc.invalidateQueries({ queryKey: ['nextup', c.userId] });
      qc.invalidateQueries({ queryKey: ['episodes', c.userId] });
      qc.invalidateQueries({ queryKey: ['item', c.userId] });
    },
  });
}

/** Rafraîchit tout ce qui dépend de la progression après une lecture. */
export function useRefreshAfterPlayback() {
  const c = useClient();
  const qc = useQueryClient();
  return () => {
    for (const k of ['resume', 'nextup', 'episodes', 'item', 'latest', 'favorites']) {
      qc.invalidateQueries({ queryKey: [k, c.userId] });
    }
  };
}
