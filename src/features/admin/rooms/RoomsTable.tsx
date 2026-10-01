import { Box, Input, NativeSelect, Stack, Table, Text, VStack } from '@chakra-ui/react';
import { createColumnHelper, flexRender, useTable } from '@tanstack/react-table';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RoomStatus } from '../../rooms/types';
import { LANGUAGE_OPTIONS } from '../../rooms/constants';
import type { AdminRoomDto } from './types';
import type { AdminRoomsSort, AdminRoomsSortField } from './sorts';
import { ADMIN_ROOM_STATUS_OPTIONS, type AdminRoomsFilters } from './filters';
import { roomStatusTextKey } from '../../rooms/shared/roomStatusText';
import { ColumnResizeHandle } from '../shared/table/ColumnResizeHandle';
import { adminTableFeatures } from '../shared/table/features';
import { SortHeaderButton } from '../shared/table/SortHeaderButton';
import { RoundTitle } from '../../rooms/shared/RoundTitle';
import {
  ROOMS_COLUMN_SIZING,
  ROOMS_HEADER_CONTROL_HEIGHTS,
  ROOMS_HEADER_MIN_HEIGHT,
  ROOMS_STACK_GAP,
  ROOMS_TABLE_MIN_WIDTH,
} from './roomsTable.constants';

const columnHelper = createColumnHelper<typeof adminTableFeatures, AdminRoomDto>();

type FilterOption = readonly [string, string];
type RoomsColumn =
  'status' | 'id' | 'players' | 'scores' | 'rounds' | 'language' | 'createdAt' | 'lastUpdatedAt';

export function RoomsTable(props: {
  rooms: AdminRoomDto[];
  selectedRoomIds: string[];
  onSelectionChange: (roomIds: string[], selected: boolean) => void;
  sort: AdminRoomsSort;
  onSortChange: (field: AdminRoomsSortField) => void;
  filters: AdminRoomsFilters;
  onFilterChange: (filters: AdminRoomsFilters) => void;
  onFilterApply: (filters?: AdminRoomsFilters) => void;
  onOpenRoom: (room: AdminRoomDto) => void;
}) {
  const { t } = useTranslation();
  const [columnSizing, setColumnSizing] = useState<Record<string, number>>({});
  const selectedRoomIds = useMemo(() => new Set(props.selectedRoomIds), [props.selectedRoomIds]);
  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: 'selection',
          header: () => {
            const allSelected =
              props.rooms.length > 0 && props.rooms.every((room) => selectedRoomIds.has(room.id));
            const someSelected = props.rooms.some((room) => selectedRoomIds.has(room.id));

            return (
              <HeaderStack>
                <Box
                  height={ROOMS_HEADER_CONTROL_HEIGHTS.select}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                >
                  <input
                    type="checkbox"
                    aria-label={t('admin.rooms.columns.roomId')}
                    aria-checked={someSelected && !allSelected ? 'mixed' : allSelected}
                    checked={allSelected}
                    style={{
                      width: 18,
                      height: 18,
                      cursor: 'pointer',
                      transform: 'translateY(-5px)',
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                    }}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                    }}
                    onChange={(event) => {
                      props.onSelectionChange(
                        props.rooms.map((room) => room.id),
                        event.currentTarget.checked,
                      );
                    }}
                  />
                </Box>
              </HeaderStack>
            );
          },
          cell: ({ row }) => (
            <Box display="flex" alignItems="center" justifyContent="center" h="full">
              <input
                type="checkbox"
                aria-label={`${t('admin.rooms.columns.roomId')}: ${row.original.id}`}
                checked={selectedRoomIds.has(row.original.id)}
                style={{ width: 18, height: 18, cursor: 'pointer' }}
                onClick={(event) => {
                  event.stopPropagation();
                }}
                onKeyDown={(event) => {
                  event.stopPropagation();
                }}
                onChange={(event) => {
                  props.onSelectionChange([row.original.id], event.currentTarget.checked);
                }}
              />
            </Box>
          ),
          size: 48,
          minSize: 48,
          maxSize: 48,
          enableResizing: false,
        }),
        columnHelper.accessor('status', {
          header: () => (
            <SelectFilterHeader
              label={t('admin.rooms.columns.status')}
              field="status"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.statuses[0] ?? ''}
              options={[
                ['', ''],
                ...ADMIN_ROOM_STATUS_OPTIONS.map(
                  (status) => [status, t(roomStatusTextKey[status])] as const,
                ),
              ]}
              onChange={([value]) => {
                const nextFilters = {
                  ...props.filters,
                  statuses: value ? [value as RoomStatus] : [],
                };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => <RoundTitle roomStatus={info.getValue()} statusOnly />,
          ...ROOMS_COLUMN_SIZING.status,
        }),
        columnHelper.accessor('id', {
          header: () => (
            <TextFilterHeader
              label={t('admin.rooms.columns.roomId')}
              field="roomId"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.roomId}
              onApply={(value) => {
                const nextFilters = { ...props.filters, roomId: value };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => (
            <Text title={info.getValue()} truncate>
              {info.getValue()}
            </Text>
          ),
          ...ROOMS_COLUMN_SIZING.id,
        }),
        columnHelper.display({
          id: 'players',
          header: () => (
            <TextFilterHeader
              label={t('admin.rooms.columns.players')}
              field="players"
              sort={props.sort}
              onSortChange={props.onSortChange}
              filterLabel={t('admin.rooms.filters.playerSearch')}
              value={props.filters.playerSearch}
              onApply={(value) => {
                const nextFilters = { ...props.filters, playerSearch: value };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: ({ row }) => (
            <Stack gap={ROOMS_STACK_GAP}>
              {row.original.players.map((player) => (
                <Box key={player.id}>
                  <Text>{player.displayName ?? '—'}</Text>
                </Box>
              ))}
            </Stack>
          ),
          ...ROOMS_COLUMN_SIZING.players,
        }),
        columnHelper.display({
          id: 'scores',
          header: () => <StaticHeader label={t('admin.rooms.columns.scores')} />,
          cell: ({ row }) => (
            <Stack gap={ROOMS_STACK_GAP}>
              {row.original.players.map((player) => (
                <Text key={player.id}>
                  {player.matchScore ?? '—'}{' '}
                  <Text as="span" fontSize="sm" color="fg" opacity={0.6}>
                    ({t('admin.rooms.wins', { count: player.wins })})
                  </Text>
                </Text>
              ))}
            </Stack>
          ),
          ...ROOMS_COLUMN_SIZING.scores,
        }),
        columnHelper.accessor('configuredRounds', {
          id: 'rounds',
          header: () => (
            <SelectFilterHeader
              label={t('admin.rooms.columns.rounds')}
              field="rounds"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.rounds}
              options={[
                ['', ''],
                ['FIVE', t('admin.rooms.rounds.FIVE')],
                ['TEN', t('admin.rooms.rounds.TEN')],
                ['ENDLESS', t('admin.rooms.rounds.ENDLESS')],
              ]}
              onChange={([value]) => {
                const nextFilters = {
                  ...props.filters,
                  rounds: value as AdminRoomsFilters['rounds'],
                };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => t(`admin.rooms.rounds.${String(info.getValue())}`),
          ...ROOMS_COLUMN_SIZING.rounds,
        }),
        columnHelper.accessor('language', {
          header: () => (
            <SelectFilterHeader
              label={t('admin.rooms.columns.language')}
              field="language"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.language}
              options={[
                ['', ''],
                ...LANGUAGE_OPTIONS.map((option) => [option.value, t(option.labelKey)] as const),
              ]}
              onChange={([value]) => {
                const nextFilters = {
                  ...props.filters,
                  language: value as AdminRoomsFilters['language'],
                };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => t(`roomLanguage.${info.getValue().toLowerCase()}`),
          ...ROOMS_COLUMN_SIZING.language,
        }),
        columnHelper.accessor('createdAt', {
          header: () => (
            <DateFilterHeader
              label={t('admin.rooms.columns.createdAt')}
              field="createdAt"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.createdAt}
              onApply={(value) => {
                const nextFilters = { ...props.filters, createdAt: value };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => new Date(info.getValue()).toLocaleDateString(),
          ...ROOMS_COLUMN_SIZING.createdAt,
        }),
        columnHelper.accessor('lastUpdatedAt', {
          header: () => (
            <DateFilterHeader
              label={t('admin.rooms.columns.lastUpdatedAt')}
              field="lastUpdatedAt"
              sort={props.sort}
              onSortChange={props.onSortChange}
              value={props.filters.lastUpdatedAt}
              onApply={(value) => {
                const nextFilters = { ...props.filters, lastUpdatedAt: value };
                props.onFilterChange(nextFilters);
                props.onFilterApply(nextFilters);
              }}
            />
          ),
          cell: (info) => new Date(info.getValue()).toLocaleDateString(),
          ...ROOMS_COLUMN_SIZING.lastUpdatedAt,
        }),
      ]),
    [props, selectedRoomIds, t],
  );

  const table = useTable({
    features: adminTableFeatures,
    columns,
    data: props.rooms,
    columnResizeMode: 'onChange',
    state: { columnSizing },
    onColumnSizingChange: setColumnSizing,
  });

  const resizeLabels: Record<RoomsColumn, string> = {
    status: t('admin.rooms.columns.status'),
    id: t('admin.rooms.columns.roomId'),
    players: t('admin.rooms.columns.players'),
    scores: t('admin.rooms.columns.scores'),
    rounds: t('admin.rooms.columns.rounds'),
    language: t('admin.rooms.columns.language'),
    createdAt: t('admin.rooms.columns.createdAt'),
    lastUpdatedAt: t('admin.rooms.columns.lastUpdatedAt'),
  };

  return (
    <Box borderWidth="1px" borderRadius="xl" overflowX="auto" overflowY="hidden">
      <Table.Root tableLayout="fixed" width="full" minW={ROOMS_TABLE_MIN_WIDTH}>
        <colgroup>
          {table.getAllLeafColumns().map((column) => (
            <col key={column.id} style={{ width: `${String(column.getSize())}px` }} />
          ))}
        </colgroup>
        <Table.Header>
          {table.getHeaderGroups().map((headerGroup) => (
            <Table.Row key={headerGroup.id} bg="bg.mutedCard">
              {headerGroup.headers.map((header) => (
                <Table.ColumnHeader key={header.id} truncate p={0} position="relative">
                  {!header.isPlaceholder &&
                    (typeof header.column.columnDef.header === 'function'
                      ? header.column.columnDef.header(header.getContext())
                      : header.column.columnDef.header)}
                  {header.column.getCanResize() && (
                    <ColumnResizeHandle
                      header={header}
                      table={table}
                      label={resizeLabels[header.column.id as RoomsColumn]}
                    />
                  )}
                </Table.ColumnHeader>
              ))}
            </Table.Row>
          ))}
        </Table.Header>
        <Table.Body>
          {table.getRowModel().rows.map((row) => (
            <Table.Row
              key={row.id}
              tabIndex={0}
              cursor="pointer"
              aria-label={`${t('admin.rooms.columns.roomId')}: ${row.original.id}`}
              onClick={() => {
                props.onOpenRoom(row.original);
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') {
                  return;
                }
                event.preventDefault();
                props.onOpenRoom(row.original);
              }}
              _hover={{ bg: 'bg.mutedCard' }}
              _focusVisible={{ outline: '2px solid', outlineColor: 'fg.primary' }}
            >
              {row.getAllCells().map((cell) => (
                <Table.Cell
                  key={cell.id}
                  verticalAlign={cell.column.id === 'selection' ? 'middle' : 'top'}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </Table.Cell>
              ))}
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Box>
  );
}

function HeaderStack(props: { children: ReactNode }) {
  return (
    <VStack align="stretch" gap={ROOMS_STACK_GAP} py={2} px={1} minH={ROOMS_HEADER_MIN_HEIGHT}>
      {props.children}
    </VStack>
  );
}

function SortableHeaderStack(props: {
  label: string;
  field: AdminRoomsSortField;
  sort: AdminRoomsSort;
  onSortChange: (field: AdminRoomsSortField) => void;
  children: ReactNode;
}) {
  return (
    <HeaderStack>
      <SortHeaderButton
        label={props.label}
        field={props.field}
        sort={props.sort}
        onSortChange={props.onSortChange}
      />
      {props.children}
    </HeaderStack>
  );
}

function StaticHeader({ label }: { label: string }) {
  return (
    <HeaderStack>
      <Text fontSize="sm" fontWeight="medium" truncate>
        {label}
      </Text>
      <Box height={ROOMS_HEADER_CONTROL_HEIGHTS.text} />
    </HeaderStack>
  );
}

function DateFilterHeader(props: {
  label: string;
  value: string;
  field: AdminRoomsSortField;
  sort: AdminRoomsSort;
  onSortChange: (field: AdminRoomsSortField) => void;
  onApply: (value: string) => void;
}) {
  return (
    <SortableHeaderStack
      label={props.label}
      field={props.field}
      sort={props.sort}
      onSortChange={props.onSortChange}
    >
      <Input
        type="date"
        value={props.value}
        onChange={(event) => {
          props.onApply(event.currentTarget.value);
        }}
        height={ROOMS_HEADER_CONTROL_HEIGHTS.text}
        size="sm"
        borderWidth="1px"
        borderColor="border.emphasized"
        bg="bg.panel"
        aria-label={props.label}
      />
    </SortableHeaderStack>
  );
}

function TextFilterHeader(props: {
  label: string;
  filterLabel?: string;
  value: string;
  field: AdminRoomsSortField;
  sort: AdminRoomsSort;
  onSortChange: (field: AdminRoomsSortField) => void;
  onApply: (value: string) => void;
}) {
  const [draft, setDraft] = useState(props.value);
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    props.onApply(draft);
  };

  return (
    <SortableHeaderStack
      label={props.label}
      field={props.field}
      sort={props.sort}
      onSortChange={props.onSortChange}
    >
      <Input
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onKeyDown={handleKeyDown}
        height={ROOMS_HEADER_CONTROL_HEIGHTS.text}
        size="sm"
        borderWidth="1px"
        borderColor="border.emphasized"
        bg="bg.panel"
        aria-label={props.filterLabel ?? props.label}
      />
    </SortableHeaderStack>
  );
}

function SelectFilterHeader(props: {
  label: string;
  value: string;
  options: readonly FilterOption[];
  field: AdminRoomsSortField;
  sort: AdminRoomsSort;
  onSortChange: (field: AdminRoomsSortField) => void;
  onChange: (values: string[]) => void;
}) {
  return (
    <SortableHeaderStack
      label={props.label}
      field={props.field}
      sort={props.sort}
      onSortChange={props.onSortChange}
    >
      <NativeSelect.Root>
        <NativeSelect.Field
          height={ROOMS_HEADER_CONTROL_HEIGHTS.select}
          value={props.value}
          aria-label={props.label}
          onChange={(event) => {
            props.onChange([event.currentTarget.value]);
          }}
        >
          {props.options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect.Field>
      </NativeSelect.Root>
    </SortableHeaderStack>
  );
}
