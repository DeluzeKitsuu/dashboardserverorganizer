<?php

namespace Pterodactyl\BlueprintFramework\Extensions\dashboardserverorganizer;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Pterodactyl\Http\Controllers\Controller;

class ServerOrganizerController extends Controller
{
    private const ALLOWED_COLORS = [
        'cyan',
        'emerald',
        'amber',
        'rose',
        'violet',
        'blue',
        'orange',
        'slate',
    ];

    /**
     * Fetch all custom server groups and assigned server UUIDs for the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->id;

        $groups = DB::table('server_organizer_groups')
            ->where('user_id', $userId)
            ->orderBy('position', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        $items = DB::table('server_organizer_items')
            ->where('user_id', $userId)
            ->orderBy('position', 'asc')
            ->orderBy('id', 'asc')
            ->get()
            ->groupBy('group_id');

        $formatted = $groups->map(function ($group) use ($items) {
            $groupItems = $items->get($group->id, collect());
            return [
                'id' => (int) $group->id,
                'name' => $group->name,
                'color' => $group->color,
                'position' => (int) $group->position,
                'is_collapsed' => (bool) $group->is_collapsed,
                'server_uuids' => $groupItems->pluck('server_uuid')->values()->all(),
            ];
        })->values();

        return response()->json([
            'data' => $formatted,
        ]);
    }

    /**
     * Create a new server folder/group with optional initial server assignments.
     */
    public function storeGroup(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'color' => ['required', 'string', 'in:' . implode(',', self::ALLOWED_COLORS)],
            'place_top' => ['sometimes', 'boolean'],
            'server_uuids' => ['sometimes', 'array'],
            'server_uuids.*' => ['string', 'size:36'],
        ]);

        $user = $request->user();
        $userId = (int) $user->id;
        $now = Carbon::now();
        $placeTop = (bool) ($validated['place_top'] ?? true);

        $groupId = DB::transaction(function () use ($user, $userId, $validated, $now, $placeTop) {
            if ($placeTop) {
                DB::table('server_organizer_groups')
                    ->where('user_id', $userId)
                    ->increment('position');
                $position = 0;
            } else {
                $maxPos = DB::table('server_organizer_groups')
                    ->where('user_id', $userId)
                    ->max('position');
                $position = is_null($maxPos) ? 0 : ((int) $maxPos + 1);
            }

            $id = DB::table('server_organizer_groups')->insertGetId([
                'user_id' => $userId,
                'name' => trim($validated['name']),
                'color' => $validated['color'],
                'position' => $position,
                'is_collapsed' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            if (!empty($validated['server_uuids'])) {
                $validUuids = $this->filterAccessibleServerUuids($user, $validated['server_uuids']);
                if (!empty($validUuids)) {
                    DB::table('server_organizer_items')
                        ->where('user_id', $userId)
                        ->whereIn('server_uuid', $validUuids)
                        ->delete();

                    $rows = [];
                    foreach ($validUuids as $idx => $uuid) {
                        $rows[] = [
                            'user_id' => $userId,
                            'group_id' => $id,
                            'server_uuid' => $uuid,
                            'position' => $idx,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                    DB::table('server_organizer_items')->insert($rows);
                }
            }

            return $id;
        });

        return response()->json([
            'data' => ['id' => $groupId],
        ], 201);
    }

    /**
     * Update group name, color, or collapsed state.
     */
    public function updateGroup(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->id;

        $group = DB::table('server_organizer_groups')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if (!$group) {
            return response()->json(['error' => 'Group not found.'], 404);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'color' => ['sometimes', 'string', 'in:' . implode(',', self::ALLOWED_COLORS)],
            'is_collapsed' => ['sometimes', 'boolean'],
        ]);

        $updates = ['updated_at' => Carbon::now()];
        if (array_key_exists('name', $validated)) {
            $updates['name'] = trim($validated['name']);
        }
        if (array_key_exists('color', $validated)) {
            $updates['color'] = $validated['color'];
        }
        if (array_key_exists('is_collapsed', $validated)) {
            $updates['is_collapsed'] = (bool) $validated['is_collapsed'];
        }

        DB::table('server_organizer_groups')
            ->where('id', $id)
            ->update($updates);

        return response()->json(['success' => true]);
    }

    /**
     * Move a group up or down in priority order.
     */
    public function moveGroup(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'direction' => ['required', 'in:up,down'],
        ]);

        $userId = (int) $request->user()->id;

        DB::transaction(function () use ($userId, $id, $validated) {
            $groups = DB::table('server_organizer_groups')
                ->where('user_id', $userId)
                ->orderBy('position', 'asc')
                ->orderBy('id', 'asc')
                ->get()
                ->values();

            $targetIndex = $groups->search(fn ($g) => (int) $g->id === $id);
            if ($targetIndex === false) {
                return;
            }

            $swapIndex = $validated['direction'] === 'up'
                ? $targetIndex - 1
                : $targetIndex + 1;

            if ($swapIndex < 0 || $swapIndex >= $groups->count()) {
                return;
            }

            $ordered = $groups->all();
            $temp = $ordered[$targetIndex];
            $ordered[$targetIndex] = $ordered[$swapIndex];
            $ordered[$swapIndex] = $temp;

            $now = Carbon::now();
            foreach ($ordered as $index => $grp) {
                DB::table('server_organizer_groups')
                    ->where('id', $grp->id)
                    ->update([
                        'position' => $index,
                        'updated_at' => $now,
                    ]);
            }
        });

        return response()->json(['success' => true]);
    }

    /**
     * Sync or append server UUIDs assigned to a specific group.
     */
    public function syncGroupServers(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $userId = (int) $user->id;

        $group = DB::table('server_organizer_groups')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();

        if (!$group) {
            return response()->json(['error' => 'Group not found.'], 404);
        }

        $validated = $request->validate([
            'server_uuids' => ['present', 'array'],
            'server_uuids.*' => ['string', 'size:36'],
            'mode' => ['sometimes', 'in:replace,append'],
        ]);

        $mode = $validated['mode'] ?? 'replace';
        $validUuids = $this->filterAccessibleServerUuids($user, $validated['server_uuids']);
        $now = Carbon::now();

        DB::transaction(function () use ($userId, $id, $validUuids, $mode, $now) {
            if ($mode === 'append') {
                if (empty($validUuids)) {
                    return;
                }

                // Remove from any previous folder before moving into target group
                DB::table('server_organizer_items')
                    ->where('user_id', $userId)
                    ->whereIn('server_uuid', $validUuids)
                    ->delete();

                $maxPos = DB::table('server_organizer_items')
                    ->where('group_id', $id)
                    ->max('position');
                $startPos = is_null($maxPos) ? 0 : ((int) $maxPos + 1);

                $rows = [];
                foreach ($validUuids as $idx => $uuid) {
                    $rows[] = [
                        'user_id' => $userId,
                        'group_id' => $id,
                        'server_uuid' => $uuid,
                        'position' => $startPos + $idx,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                DB::table('server_organizer_items')->insert($rows);
            } else {
                // Replace mode: synchronize group members to match selected checklist
                DB::table('server_organizer_items')
                    ->where('group_id', $id)
                    ->delete();

                if (!empty($validUuids)) {
                    DB::table('server_organizer_items')
                        ->where('user_id', $userId)
                        ->whereIn('server_uuid', $validUuids)
                        ->delete();

                    $rows = [];
                    foreach ($validUuids as $idx => $uuid) {
                        $rows[] = [
                            'user_id' => $userId,
                            'group_id' => $id,
                            'server_uuid' => $uuid,
                            'position' => $idx,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                    DB::table('server_organizer_items')->insert($rows);
                }
            }
        });

        return response()->json(['success' => true]);
    }

    /**
     * Unassign a single server from its folder (returns to ungrouped list).
     */
    public function unassignServer(Request $request, string $uuid): JsonResponse
    {
        $userId = (int) $request->user()->id;

        DB::table('server_organizer_items')
            ->where('user_id', $userId)
            ->where('server_uuid', $uuid)
            ->delete();

        return response()->json(['success' => true]);
    }

    /**
     * Delete a folder group (servers inside remain intact and return to ungrouped).
     */
    public function destroyGroup(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->id;

        $deleted = DB::table('server_organizer_groups')
            ->where('id', $id)
            ->where('user_id', $userId)
            ->delete();

        if (!$deleted) {
            return response()->json(['error' => 'Group not found.'], 404);
        }

        // Normalize position indices for remaining groups
        $remaining = DB::table('server_organizer_groups')
            ->where('user_id', $userId)
            ->orderBy('position', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        foreach ($remaining as $index => $grp) {
            DB::table('server_organizer_groups')
                ->where('id', $grp->id)
                ->update(['position' => $index]);
        }

        return response()->json(['success' => true]);
    }

    /**
     * Global usage statistics for the Admin Extension view.
     */
    public function adminStats(Request $request): JsonResponse
    {
        if (!$request->user() || !$request->user()->root_admin) {
            abort(403, 'Forbidden.');
        }

        return response()->json([
            'data' => [
                'total_groups' => DB::table('server_organizer_groups')->count(),
                'total_organized_servers' => DB::table('server_organizer_items')->count(),
                'active_users' => DB::table('server_organizer_groups')->distinct('user_id')->count('user_id'),
                'color_breakdown' => DB::table('server_organizer_groups')
                    ->select('color', DB::raw('COUNT(*) as total'))
                    ->groupBy('color')
                    ->orderByDesc('total')
                    ->get(),
            ],
        ]);
    }

    /**
     * Ensure the authenticated user actually has access to the requested server UUIDs.
     */
    private function filterAccessibleServerUuids(object $user, array $uuids): array
    {
        $unique = array_values(array_unique(array_filter($uuids)));
        if (empty($unique)) {
            return [];
        }

        if ($user->root_admin) {
            return DB::table('servers')
                ->whereIn('uuid', $unique)
                ->pluck('uuid')
                ->all();
        }

        $owned = DB::table('servers')
            ->where('owner_id', $user->id)
            ->whereIn('uuid', $unique)
            ->pluck('uuid')
            ->all();

        $subuser = DB::table('servers')
            ->join('subusers', 'servers.id', '=', 'subusers.server_id')
            ->where('subusers.user_id', $user->id)
            ->whereIn('servers.uuid', $unique)
            ->pluck('servers.uuid')
            ->all();

        return array_values(array_unique(array_merge($owned, $subuser)));
    }
}