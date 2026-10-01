import {
  Button,
  CloseButton,
  Dialog,
  Heading,
  HStack,
  Portal,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react';
import { Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  adminRoomsFiltersEqual,
  EMPTY_ADMIN_ROOMS_FILTERS,
  getActiveAdminRoomsFilters,
  trimAdminRoomsFilters,
} from './filters';
import {
  type AdminRoomsSort,
  type AdminRoomsSortField,
  toAdminRoomsSortParam,
  toggleAdminRoomsSort,
} from './sorts';
import { UNAUTHENTICATED_CODE, WdsApiError } from '../../../shared/api/apiError';
import { getErrorMessage } from '../../../shared/api/errors';
import type { AdminRoomDto } from './types';
import { AuthErrorAlert } from '../../auth/AuthErrorAlert';
import { useMeQuery } from '../../auth/queries';
import { ErrorAlert } from '../../../shared/ui/ErrorAlert';
import { RoomDetailsDrawer } from './RoomDetailsDrawer';
import { RoomsSkeleton } from './RoomsSkeleton';
import { RoomsTable } from './RoomsTable';
import { useAdminRoomsQuery, useDeleteAdminRoomsMutation } from './queries';

export function RoomsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: me, error: authError, refetch: refetchAuth } = useMeQuery();
  const [filterDraft, setFilterDraft] = useState(EMPTY_ADMIN_ROOMS_FILTERS);
  const [filters, setFilters] = useState(EMPTY_ADMIN_ROOMS_FILTERS);
  const [sort, setSort] = useState<AdminRoomsSort>(null);
  const [selectedRoom, setSelectedRoom] = useState<AdminRoomDto | null>(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  useEffect(() => {
    if (me && !isAdmin) {
      void navigate('/', { replace: true });
    }
  }, [me, isAdmin, navigate]);

  const shouldFetchRooms = me === null || isAdmin;
  const sortParam = toAdminRoomsSortParam(sort);
  const activeFilters = getActiveAdminRoomsFilters(filters);
  const { data, isLoading, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, error } =
    useAdminRoomsQuery({ sort: sortParam, filters: activeFilters, enabled: shouldFetchRooms });
  const deleteRoomsMutation = useDeleteAdminRoomsMutation();
  const rooms = useMemo(() => data?.pages.flatMap((page) => page.content) ?? [], [data?.pages]);
  const loadedRoomIds = new Set(rooms.map((room) => room.id));
  const selectedLoadedRoomIds = selectedRoomIds.filter((roomId) => loadedRoomIds.has(roomId));

  useEffect(() => {
    if (error instanceof WdsApiError && error.status === 403) {
      void navigate('/', { replace: true });
    }
  }, [error, navigate]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || isFetchingNextPage) {
          return;
        }
        void fetchNextPage();
      },
      { rootMargin: '200px' },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const applyFilters = (nextDraft = filterDraft) => {
    const nextFilters = trimAdminRoomsFilters(nextDraft);
    setFilters((current) => (adminRoomsFiltersEqual(current, nextFilters) ? current : nextFilters));
    setSelectedRoomIds([]);
  };

  const handleSortChange = (field: AdminRoomsSortField) => {
    setSort((current) => toggleAdminRoomsSort(current, field));
  };

  const handleSelectionChange = (roomIds: string[], selected: boolean) => {
    const changedRoomIds = new Set(roomIds);
    setSelectedRoomIds((current) => {
      const loadedSelection = current.filter((roomId) => loadedRoomIds.has(roomId));
      return selected
        ? [...new Set([...loadedSelection, ...roomIds])]
        : loadedSelection.filter((roomId) => !changedRoomIds.has(roomId));
    });
  };

  const handleBulkDelete = () => {
    if (selectedLoadedRoomIds.length === 0 || deleteRoomsMutation.isPending) {
      return;
    }

    deleteRoomsMutation.mutate(selectedLoadedRoomIds, {
      onSuccess: () => {
        setSelectedRoomIds([]);
        setIsBulkDeleteOpen(false);
      },
    });
  };

  if (authError && me === undefined) {
    return <AuthErrorAlert error={authError} onRetry={() => void refetchAuth()} />;
  }

  if (!data && (isLoading || isFetching)) {
    return <RoomsSkeleton />;
  }

  if (error) {
    if (
      error instanceof WdsApiError &&
      (error.code === UNAUTHENTICATED_CODE || error.status === 403)
    ) {
      return null;
    }

    return <ErrorAlert title={t('admin.rooms.errorTitle')} message={getErrorMessage(error)} />;
  }

  if (!me) {
    return <RoomsSkeleton />;
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <Stack gap={4}>
      <Heading size="lg" textAlign="center">
        {t('admin.rooms.title')}
      </Heading>
      <HStack justifyContent="flex-end">
        <Button
          colorPalette="red"
          variant="outline"
          disabled={selectedLoadedRoomIds.length === 0 || deleteRoomsMutation.isPending}
          onClick={() => {
            deleteRoomsMutation.reset();
            setIsBulkDeleteOpen(true);
          }}
        >
          <Trash2 size={16} aria-hidden="true" />
          {t('admin.rooms.selection.deleteSelected', { count: selectedLoadedRoomIds.length })}
        </Button>
      </HStack>
      <RoomsTable
        rooms={rooms}
        selectedRoomIds={selectedLoadedRoomIds}
        onSelectionChange={handleSelectionChange}
        sort={sort}
        onSortChange={handleSortChange}
        filters={filterDraft}
        onFilterChange={(nextFilters) => {
          setFilterDraft(nextFilters);
        }}
        onFilterApply={applyFilters}
        onOpenRoom={(room) => {
          setSelectedRoom(room);
        }}
      />
      {rooms.length === 0 ? <Text textAlign="center">{t('admin.rooms.empty')}</Text> : null}
      {isFetchingNextPage ? (
        <Stack align="center">
          <Spinner size="sm" />
        </Stack>
      ) : null}
      {hasNextPage ? <div ref={loadMoreRef} aria-hidden="true" /> : null}
      <RoomDetailsDrawer
        room={selectedRoom}
        onClose={() => {
          setSelectedRoom(null);
        }}
      />
      <Dialog.Root
        open={isBulkDeleteOpen}
        onOpenChange={(details) => {
          if (!details.open && deleteRoomsMutation.isPending) {
            return;
          }
          if (details.open) {
            deleteRoomsMutation.reset();
          }
          setIsBulkDeleteOpen(details.open);
        }}
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content
              bg="bg.card"
              borderWidth="1px"
              borderColor="border.divider"
              borderRadius="lg"
              boxShadow="2xl"
              mx={4}
            >
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" disabled={deleteRoomsMutation.isPending} />
              </Dialog.CloseTrigger>
              <Dialog.Header>
                <Dialog.Title fontSize="lg">
                  {t('admin.rooms.selection.deleteTitle', { count: selectedLoadedRoomIds.length })}
                </Dialog.Title>
              </Dialog.Header>
              {deleteRoomsMutation.error ? (
                <Dialog.Body pt={0}>
                  <ErrorAlert
                    title={t('admin.rooms.selection.deleteFailedTitle')}
                    message={getErrorMessage(deleteRoomsMutation.error)}
                  />
                </Dialog.Body>
              ) : null}
              <Dialog.Footer gap={3} pt={4}>
                <Dialog.ActionTrigger asChild>
                  <Button
                    variant="outline"
                    bg="bg.keyboard"
                    disabled={deleteRoomsMutation.isPending}
                  >
                    {t('admin.rooms.selection.deleteCancel')}
                  </Button>
                </Dialog.ActionTrigger>
                <Button
                  colorPalette="red"
                  loading={deleteRoomsMutation.isPending}
                  disabled={selectedLoadedRoomIds.length === 0}
                  onClick={handleBulkDelete}
                >
                  {t('admin.rooms.selection.deleteConfirm', {
                    count: selectedLoadedRoomIds.length,
                  })}
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Stack>
  );
}
