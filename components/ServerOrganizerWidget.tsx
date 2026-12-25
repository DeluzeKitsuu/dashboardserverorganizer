import React, { useCallback, useEffect, useMemo, useState } from 'react';
import http from '@/api/http';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faFolder,
    faFolderOpen,
    faFolderPlus,
    faArrowUp,
    faArrowDown,
    faEdit,
    faTrash,
    faServer,
    faChevronDown,
    faChevronRight,
    faPlus,
    faTimes,
    faCheck,
    faEye,
    faEyeSlash,
    faLayerGroup,
    faExchangeAlt,
    faMemory,
    faMicrochip,
    faHdd,
} from '@fortawesome/free-solid-svg-icons';

interface OrganizerGroup {
    id: number;
    name: string;
    color: ColorKey;
    position: number;
    is_collapsed: boolean;
    server_uuids: string[];
}

interface ClientServer {
    uuid: string;
    identifier: string;
    name: string;
    description: string;
    status: string | null;
    is_suspended: boolean;
    is_installing: boolean;
    is_transferring: boolean;
    limits: {
        memory: number;
        disk: number;
        cpu: number;
    };
    allocation: string;
}

type ColorKey = 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet' | 'blue' | 'orange' | 'slate';

interface ColorTheme {
    key: ColorKey;
    label: string;
    swatch: string;
    borderLeft: string;
    badge: string;
    icon: string;
    glow: string;
}

const COLOR_THEMES: Record<ColorKey, ColorTheme> = {
    cyan: {
        key: 'cyan',
        label: 'Cyan',
        swatch: 'bg-cyan-500',
        borderLeft: 'border-l-cyan-500',
        badge: 'bg-cyan-500 bg-opacity-20 text-cyan-300 border-cyan-500 border-opacity-40',
        icon: 'text-cyan-400',
        glow: 'ring-cyan-500',
    },
    emerald: {
        key: 'emerald',
        label: 'Emerald',
        swatch: 'bg-emerald-500',
        borderLeft: 'border-l-emerald-500',
        badge: 'bg-emerald-500 bg-opacity-20 text-emerald-300 border-emerald-500 border-opacity-40',
        icon: 'text-emerald-400',
        glow: 'ring-emerald-500',
    },
    amber: {
        key: 'amber',
        label: 'Amber',
        swatch: 'bg-amber-500',
        borderLeft: 'border-l-amber-500',
        badge: 'bg-amber-500 bg-opacity-20 text-amber-300 border-amber-500 border-opacity-40',
        icon: 'text-amber-400',
        glow: 'ring-amber-500',
    },
    rose: {
        key: 'rose',
        label: 'Rose',
        swatch: 'bg-rose-500',
        borderLeft: 'border-l-rose-500',
        badge: 'bg-rose-500 bg-opacity-20 text-rose-300 border-rose-500 border-opacity-40',
        icon: 'text-rose-400',
        glow: 'ring-rose-500',
    },
    violet: {
        key: 'violet',
        label: 'Violet',
        swatch: 'bg-violet-500',
        borderLeft: 'border-l-violet-500',
        badge: 'bg-violet-500 bg-opacity-20 text-violet-300 border-violet-500 border-opacity-40',
        icon: 'text-violet-400',
        glow: 'ring-violet-500',
    },
    blue: {
        key: 'blue',
        label: 'Blue',
        swatch: 'bg-blue-500',
        borderLeft: 'border-l-blue-500',
        badge: 'bg-blue-500 bg-opacity-20 text-blue-300 border-blue-500 border-opacity-40',
        icon: 'text-blue-400',
        glow: 'ring-blue-500',
    },
    orange: {
        key: 'orange',
        label: 'Orange',
        swatch: 'bg-orange-500',
        borderLeft: 'border-l-orange-500',
        badge: 'bg-orange-500 bg-opacity-20 text-orange-300 border-orange-500 border-opacity-40',
        icon: 'text-orange-400',
        glow: 'ring-orange-500',
    },
    slate: {
        key: 'slate',
        label: 'Slate',
        swatch: 'bg-neutral-400',
        borderLeft: 'border-l-neutral-400',
        badge: 'bg-neutral-600 bg-opacity-40 text-neutral-200 border-neutral-500 border-opacity-40',
        icon: 'text-neutral-300',
        glow: 'ring-neutral-400',
    },
};

const COLOR_LIST = Object.values(COLOR_THEMES);
const HIDE_GROUPED_STORAGE_KEY = 'dso_hide_grouped_default_rows';

function formatMemory(mb: number): string {
    if (!mb || mb <= 0) return 'Unlimited';
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
    }
    return `${mb} MB`;
}

export default () => {
    const [groups, setGroups] = useState<OrganizerGroup[]>([]);
    const [servers, setServers] = useState<ClientServer[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [busy, setBusy] = useState<boolean>(false);

    // Hide default server cards below when already placed inside a folder
    const [hideGroupedBelow, setHideGroupedBelow] = useState<boolean>(() => {
        try {
            const saved = localStorage.getItem(HIDE_GROUPED_STORAGE_KEY);
            return saved === null ? true : saved === '1';
        } catch {
            return true;
        }
    });

    // Create / Edit Folder modal state
    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [editingGroup, setEditingGroup] = useState<OrganizerGroup | null>(null);
    const [formName, setFormName] = useState<string>('');
    const [formColor, setFormColor] = useState<ColorKey>('cyan');
    const [formPlaceTop, setFormPlaceTop] = useState<boolean>(true);
    const [formSelectedUuids, setFormSelectedUuids] = useState<string[]>([]);

    // Manage Servers modal state for a specific folder
    const [assignModalGroup, setAssignModalGroup] = useState<OrganizerGroup | null>(null);
    const [assignSelectedUuids, setAssignSelectedUuids] = useState<string[]>([]);

    const loadAllData = useCallback(async () => {
        try {
            const [layoutRes, serversRes] = await Promise.all([
                http.get('/api/client/extensions/dashboardserverorganizer/layout'),
                http.get('/api/client', { params: { per_page: 100 } }),
            ]);

            setGroups(layoutRes.data?.data || []);

            const rawServers = serversRes.data?.data || [];
            const parsedServers: ClientServer[] = rawServers.map((item: any) => {
                const attr = item.attributes || item;
                const allocs = attr.relationships?.allocations?.data || [];
                const defaultAlloc =
                    allocs.find((a: any) => a.attributes?.is_default) || allocs[0];
                const allocAttr = defaultAlloc?.attributes;
                const ip = allocAttr?.ip_alias || allocAttr?.ip || '';
                const port = allocAttr?.port || '';

                return {
                    uuid: attr.uuid,
                    identifier: attr.identifier,
                    name: attr.name,
                    description: attr.description || '',
                    status: attr.status || null,
                    is_suspended: Boolean(attr.is_suspended),
                    is_installing: Boolean(attr.is_installing),
                    is_transferring: Boolean(attr.is_transferring),
                    limits: {
                        memory: attr.limits?.memory ?? 0,
                        disk: attr.limits?.disk ?? 0,
                        cpu: attr.limits?.cpu ?? 0,
                    },
                    allocation: ip && port ? `${ip}:${port}` : '-',
                };
            });

            setServers(parsedServers);
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to load layout:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAllData();
    }, [loadAllData]);

    const serverMap = useMemo(() => {
        const map = new Map<string, ClientServer>();
        servers.forEach((srv) => map.set(srv.uuid, srv));
        return map;
    }, [servers]);

    const groupedIdentifiers = useMemo(() => {
        const set = new Set<string>();
        groups.forEach((g) => {
            g.server_uuids.forEach((uuid) => {
                const srv = serverMap.get(uuid);
                if (srv) {
                    set.add(srv.identifier);
                }
            });
        });
        return set;
    }, [groups, serverMap]);

    // Sync visibility of default server cards below to avoid duplicate entries
    useEffect(() => {
        const applyVisibility = () => {
            const links = document.querySelectorAll<HTMLAnchorElement>('a[href^="/server/"]');
            links.forEach((anchor) => {
                if (anchor.closest('[data-server-organizer-root="1"]')) return;

                const href = anchor.getAttribute('href') || '';
                const match = href.match(/^\/server\/([^/?#]+)/);
                if (!match) return;

                const shortId = match[1];
                const shouldHide = hideGroupedBelow && groupedIdentifiers.has(shortId);
                anchor.style.display = shouldHide ? 'none' : '';
            });
        };

        applyVisibility();

        const observer = new MutationObserver(() => applyVisibility());
        observer.observe(document.body, { childList: true, subtree: true });

        return () => {
            observer.disconnect();
            const links = document.querySelectorAll<HTMLAnchorElement>('a[href^="/server/"]');
            links.forEach((anchor) => {
                if (!anchor.closest('[data-server-organizer-root="1"]')) {
                    anchor.style.display = '';
                }
            });
        };
    }, [hideGroupedBelow, groupedIdentifiers]);

    const toggleHideGrouped = () => {
        setHideGroupedBelow((prev) => {
            const next = !prev;
            try {
                localStorage.setItem(HIDE_GROUPED_STORAGE_KEY, next ? '1' : '0');
            } catch {
                // Ignore if storage is blocked
            }
            return next;
        });
    };

    const openCreateModal = () => {
        setEditingGroup(null);
        setFormName('');
        setFormColor('cyan');
        setFormPlaceTop(true);
        setFormSelectedUuids([]);
        setModalOpen(true);
    };

    const openEditModal = (group: OrganizerGroup) => {
        setEditingGroup(group);
        setFormName(group.name);
        setFormColor(COLOR_THEMES[group.color] ? group.color : 'cyan');
        setFormSelectedUuids(group.server_uuids);
        setModalOpen(true);
    };

    const handleSaveGroupModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formName.trim() || busy) return;

        setBusy(true);
        try {
            if (editingGroup) {
                await http.put(
                    `/api/client/extensions/dashboardserverorganizer/layout/groups/${editingGroup.id}`,
                    {
                        name: formName.trim(),
                        color: formColor,
                    }
                );
                await http.post(
                    `/api/client/extensions/dashboardserverorganizer/layout/groups/${editingGroup.id}/servers`,
                    {
                        server_uuids: formSelectedUuids,
                        mode: 'replace',
                    }
                );
            } else {
                await http.post('/api/client/extensions/dashboardserverorganizer/layout/groups', {
                    name: formName.trim(),
                    color: formColor,
                    place_top: formPlaceTop,
                    server_uuids: formSelectedUuids,
                });
            }

            setModalOpen(false);
            await loadAllData();
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to save folder:', err);
        } finally {
            setBusy(false);
        }
    };

    const handleMoveGroup = async (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= groups.length || busy) return;

        const targetGroup = groups[index];

        // Optimistic UI reorder
        const nextGroups = [...groups];
        const temp = nextGroups[index];
        nextGroups[index] = nextGroups[targetIndex];
        nextGroups[targetIndex] = temp;
        setGroups(nextGroups);

        try {
            await http.post(
                `/api/client/extensions/dashboardserverorganizer/layout/groups/${targetGroup.id}/move`,
                { direction }
            );
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to reorder folder:', err);
            await loadAllData();
        }
    };

    const handleToggleCollapse = async (group: OrganizerGroup) => {
        const nextCollapsed = !group.is_collapsed;
        setGroups((prev) =>
            prev.map((g) => (g.id === group.id ? { ...g, is_collapsed: nextCollapsed } : g))
        );

        try {
            await http.put(
                `/api/client/extensions/dashboardserverorganizer/layout/groups/${group.id}`,
                { is_collapsed: nextCollapsed }
            );
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to save collapsed state:', err);
        }
    };

    const handleDeleteGroup = async (group: OrganizerGroup) => {
        if (
            !window.confirm(
                `Delete folder "${group.name}"? Servers inside will not be deleted and will return to the general server list.`
            )
        ) {
            return;
        }

        setBusy(true);
        try {
            await http.delete(
                `/api/client/extensions/dashboardserverorganizer/layout/groups/${group.id}`
            );
            await loadAllData();
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to delete folder:', err);
        } finally {
            setBusy(false);
        }
    };

    const openAssignModal = (group: OrganizerGroup) => {
        setAssignModalGroup(group);
        setAssignSelectedUuids([...group.server_uuids]);
    };

    const handleSaveAssignModal = async () => {
        if (!assignModalGroup || busy) return;
        setBusy(true);
        try {
            await http.post(
                `/api/client/extensions/dashboardserverorganizer/layout/groups/${assignModalGroup.id}/servers`,
                {
                    server_uuids: assignSelectedUuids,
                    mode: 'replace',
                }
            );
            setAssignModalGroup(null);
            await loadAllData();
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to update folder servers:', err);
        } finally {
            setBusy(false);
        }
    };

    const handleQuickMoveServer = async (serverUuid: string, targetGroupId: string) => {
        if (busy) return;
        setBusy(true);
        try {
            if (targetGroupId === 'ungroup') {
                await http.delete(
                    `/api/client/extensions/dashboardserverorganizer/layout/servers/${serverUuid}`
                );
            } else {
                await http.post(
                    `/api/client/extensions/dashboardserverorganizer/layout/groups/${targetGroupId}/servers`,
                    {
                        server_uuids: [serverUuid],
                        mode: 'append',
                    }
                );
            }
            await loadAllData();
        } catch (err) {
            console.error('[DashboardServerOrganizer] Failed to move server:', err);
        } finally {
            setBusy(false);
        }
    };

    if (loading) {
        return null;
    }

    // Map server UUID -> group name (for indicator badges inside selection modals)
    const uuidToGroupName = new Map<string, string>();
    groups.forEach((g) => {
        g.server_uuids.forEach((u) => uuidToGroupName.set(u, g.name));
    });

    return (
        <div data-server-organizer-root="1" className="w-full mb-5 space-y-3">
            {/* Organizer Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded bg-neutral-800 border border-neutral-700 shadow-sm">
                <div className="flex items-center space-x-2.5">
                    <FontAwesomeIcon icon={faLayerGroup} className="text-cyan-400" />
                    <span className="text-xs font-semibold text-neutral-100 tracking-wide">
                        Server Folders &amp; Priority Organizer
                    </span>
                    {groups.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-700 text-neutral-300">
                            {groups.length} {groups.length === 1 ? 'Folder' : 'Folders'} •{' '}
                            {groupedIdentifiers.size}{' '}
                            {groupedIdentifiers.size === 1 ? 'Server' : 'Servers'}
                        </span>
                    )}
                </div>

                <div className="flex items-center space-x-2">
                    {groups.length > 0 && groupedIdentifiers.size > 0 && (
                        <button
                            type="button"
                            onClick={toggleHideGrouped}
                            title="Hide servers already assigned to a folder from the default list below"
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded text-xs border transition ${
                                hideGroupedBelow
                                    ? 'bg-neutral-700 border-neutral-600 text-cyan-300'
                                    : 'bg-neutral-900 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                            }`}
                        >
                            <FontAwesomeIcon icon={hideGroupedBelow ? faEyeSlash : faEye} />
                            <span>
                                {hideGroupedBelow ? 'Folder Focus: ON' : 'Folder Focus: OFF'}
                            </span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition shadow-sm"
                    >
                        <FontAwesomeIcon icon={faFolderPlus} />
                        <span>Create Server Folder</span>
                    </button>
                </div>
            </div>

            {/* Color-Coded Folder Groups */}
            {groups.map((group, idx) => {
                const theme = COLOR_THEMES[group.color] || COLOR_THEMES.cyan;
                const groupServers = group.server_uuids
                    .map((uuid) => serverMap.get(uuid))
                    .filter((s): s is ClientServer => Boolean(s));

                return (
                    <div
                        key={group.id}
                        className={`rounded bg-neutral-800 border border-neutral-700 border-l-4 ${theme.borderLeft} shadow-md overflow-hidden`}
                    >
                        {/* Folder Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-neutral-900 bg-opacity-50 border-b border-neutral-700">
                            <button
                                type="button"
                                onClick={() => handleToggleCollapse(group)}
                                className="flex items-center space-x-2.5 text-left group focus:outline-none"
                            >
                                <FontAwesomeIcon
                                    icon={group.is_collapsed ? faChevronRight : faChevronDown}
                                    className="text-neutral-400 text-xs w-3"
                                />
                                <FontAwesomeIcon
                                    icon={group.is_collapsed ? faFolder : faFolderOpen}
                                    className={`${theme.icon} text-sm`}
                                />
                                <span className="text-sm font-bold text-neutral-100 group-hover:text-white">
                                    {group.name}
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${theme.badge}`}
                                >
                                    {groupServers.length}{' '}
                                    {groupServers.length === 1 ? 'Server' : 'Servers'}
                                </span>
                                {idx === 0 && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-700 text-neutral-300">
                                        Priority #1
                                    </span>
                                )}
                            </button>

                            {/* Priority Up/Down & Folder Controls */}
                            <div className="flex items-center space-x-1.5">
                                <button
                                    type="button"
                                    onClick={() => openAssignModal(group)}
                                    title="Add or manage servers in this folder"
                                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-neutral-700 hover:bg-neutral-600 text-neutral-200 text-xs transition"
                                >
                                    <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
                                    <span>Manage Servers</span>
                                </button>

                                <div className="inline-flex rounded bg-neutral-700 overflow-hidden border border-neutral-600">
                                    <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => handleMoveGroup(idx, 'up')}
                                        title="Move folder up (higher priority)"
                                        className="px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-600 disabled:opacity-35 disabled:cursor-not-allowed transition"
                                    >
                                        <FontAwesomeIcon icon={faArrowUp} />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === groups.length - 1}
                                        onClick={() => handleMoveGroup(idx, 'down')}
                                        title="Move folder down"
                                        className="px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-600 disabled:opacity-35 disabled:cursor-not-allowed border-l border-neutral-600 transition"
                                    >
                                        <FontAwesomeIcon icon={faArrowDown} />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openEditModal(group)}
                                    title="Edit folder name & color"
                                    className="p-1.5 rounded bg-neutral-700 hover:bg-neutral-600 text-neutral-300 text-xs transition"
                                >
                                    <FontAwesomeIcon icon={faEdit} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleDeleteGroup(group)}
                                    title="Delete folder"
                                    className="p-1.5 rounded bg-neutral-700 hover:bg-red-600 text-neutral-300 hover:text-white text-xs transition"
                                >
                                    <FontAwesomeIcon icon={faTrash} />
                                </button>
                            </div>
                        </div>

                        {/* Folder Server Cards */}
                        {!group.is_collapsed && (
                            <div className="p-3 space-y-2">
                                {groupServers.length === 0 ? (
                                    <div className="flex items-center justify-between px-3 py-3 rounded bg-neutral-900 bg-opacity-50 border border-dashed border-neutral-700 text-xs text-neutral-400">
                                        <span>
                                            This folder is empty. Assign server containers to this group.
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openAssignModal(group)}
                                            className="text-cyan-400 hover:text-cyan-300 font-semibold"
                                        >
                                            + Select Servers
                                        </button>
                                    </div>
                                ) : (
                                    groupServers.map((srv) => (
                                        <div
                                            key={srv.uuid}
                                            className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded bg-neutral-900 hover:bg-neutral-950 border border-neutral-700 transition"
                                        >
                                            {/* Direct Link to Server Console */}
                                            <a
                                                href={`/server/${srv.identifier}`}
                                                className="flex items-center space-x-3 flex-1 min-w-[200px] text-neutral-100 hover:text-white no-underline"
                                            >
                                                <div
                                                    className={`w-8 h-8 rounded flex items-center justify-center bg-neutral-800 border border-neutral-700 ${theme.icon}`}
                                                >
                                                    <FontAwesomeIcon icon={faServer} />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="text-sm font-semibold truncate">
                                                            {srv.name}
                                                        </span>
                                                        {srv.is_suspended && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                                                                SUSPENDED
                                                            </span>
                                                        )}
                                                        {srv.is_installing && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-neutral-900">
                                                                INSTALLING
                                                            </span>
                                                        )}
                                                    </div>
                                                    {srv.description && (
                                                        <p className="text-[11px] text-neutral-400 truncate max-w-md">
                                                            {srv.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </a>

                                            {/* IP & Resource Specs */}
                                            <div className="hidden md:flex items-center space-x-4 text-xs text-neutral-400 font-mono">
                                                <span>{srv.allocation}</span>
                                                <span className="inline-flex items-center space-x-1">
                                                    <FontAwesomeIcon
                                                        icon={faMicrochip}
                                                        className="text-neutral-500"
                                                    />
                                                    <span>
                                                        {srv.limits.cpu > 0
                                                            ? `${srv.limits.cpu}%`
                                                            : '∞'}
                                                    </span>
                                                </span>
                                                <span className="inline-flex items-center space-x-1">
                                                    <FontAwesomeIcon
                                                        icon={faMemory}
                                                        className="text-neutral-500"
                                                    />
                                                    <span>{formatMemory(srv.limits.memory)}</span>
                                                </span>
                                                <span className="inline-flex items-center space-x-1">
                                                    <FontAwesomeIcon
                                                        icon={faHdd}
                                                        className="text-neutral-500"
                                                    />
                                                    <span>{formatMemory(srv.limits.disk)}</span>
                                                </span>
                                            </div>

                                            {/* Quick Move / Unassign Controls */}
                                            <div className="flex items-center space-x-1.5">
                                                {groups.length > 1 && (
                                                    <div className="relative inline-flex items-center">
                                                        <FontAwesomeIcon
                                                            icon={faExchangeAlt}
                                                            className="text-neutral-400 text-[10px] mr-1.5"
                                                        />
                                                        <select
                                                            aria-label="Move to another folder"
                                                            value={String(group.id)}
                                                            onChange={(e) =>
                                                                handleQuickMoveServer(
                                                                    srv.uuid,
                                                                    e.target.value
                                                                )
                                                            }
                                                            className="bg-neutral-800 border border-neutral-600 rounded px-2 py-1 text-[11px] text-neutral-200 focus:outline-none focus:border-cyan-500"
                                                        >
                                                            {groups.map((targetG) => (
                                                                <option
                                                                    key={targetG.id}
                                                                    value={String(targetG.id)}
                                                                >
                                                                    Folder: {targetG.name}
                                                                </option>
                                                            ))}
                                                            <option value="ungroup">
                                                                Remove from Folder
                                                            </option>
                                                        </select>
                                                    </div>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleQuickMoveServer(srv.uuid, 'ungroup')
                                                    }
                                                    title="Remove server from this folder"
                                                    className="p-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-400 hover:text-red-300 text-xs transition"
                                                >
                                                    <FontAwesomeIcon icon={faTimes} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                );
            })}

            {/* Create / Edit Folder Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 p-4">
                    <div className="w-full max-w-lg rounded-lg bg-neutral-800 border border-neutral-700 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-3.5 bg-neutral-900 border-b border-neutral-700">
                            <h3 className="text-sm font-bold text-neutral-100">
                                {editingGroup ? 'Edit Server Folder' : 'Create New Server Folder'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="text-neutral-400 hover:text-neutral-200"
                            >
                                <FontAwesomeIcon icon={faTimes} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveGroupModal} className="p-5 space-y-4 text-xs">
                            <div>
                                <label className="block font-semibold text-neutral-300 mb-1.5">
                                    Folder / Group Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={100}
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    placeholder="e.g., Production Servers, Minecraft Network, Discord Bots"
                                    className="w-full px-3 py-2 rounded bg-neutral-900 border border-neutral-700 text-neutral-100 focus:outline-none focus:border-cyan-500"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-neutral-300 mb-1.5">
                                    Folder Identity Color
                                </label>
                                <div className="grid grid-cols-4 gap-2">
                                    {COLOR_LIST.map((c) => {
                                        const selected = formColor === c.key;
                                        return (
                                            <button
                                                key={c.key}
                                                type="button"
                                                onClick={() => setFormColor(c.key)}
                                                className={`flex items-center space-x-2 px-2.5 py-2 rounded border text-left transition ${
                                                    selected
                                                        ? `bg-neutral-900 border-white ring-1 ${c.glow} text-white`
                                                        : 'bg-neutral-900 bg-opacity-60 border-neutral-700 text-neutral-300 hover:border-neutral-500'
                                                }`}
                                            >
                                                <span
                                                    className={`w-3.5 h-3.5 rounded-full flex-shrink-0 ${c.swatch}`}
                                                />
                                                <span className="truncate font-medium">
                                                    {c.label}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {!editingGroup && (
                                <label className="flex items-center space-x-2 text-neutral-300 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formPlaceTop}
                                        onChange={(e) => setFormPlaceTop(e.target.checked)}
                                        className="rounded bg-neutral-900 border-neutral-600 text-cyan-500"
                                    />
                                    <span>Place at the very top (Highest Priority)</span>
                                </label>
                            )}

                            {servers.length > 0 && (
                                <div>
                                    <label className="block font-semibold text-neutral-300 mb-1.5">
                                        Select Servers in This Folder ({formSelectedUuids.length}{' '}
                                        selected)
                                    </label>
                                    <div className="max-h-48 overflow-y-auto rounded bg-neutral-900 border border-neutral-700 divide-y divide-neutral-800">
                                        {servers.map((srv) => {
                                            const checked = formSelectedUuids.includes(srv.uuid);
                                            const currentOwnerGroup = uuidToGroupName.get(srv.uuid);
                                            return (
                                                <label
                                                    key={srv.uuid}
                                                    className="flex items-center justify-between px-3 py-2 hover:bg-neutral-800 cursor-pointer"
                                                >
                                                    <div className="flex items-center space-x-2.5 min-w-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => {
                                                                setFormSelectedUuids((prev) =>
                                                                    prev.includes(srv.uuid)
                                                                        ? prev.filter(
                                                                              (u) => u !== srv.uuid
                                                                          )
                                                                        : [...prev, srv.uuid]
                                                                );
                                                            }}
                                                            className="rounded bg-neutral-800 border-neutral-600 text-cyan-500"
                                                        />
                                                        <span className="text-neutral-200 font-medium truncate">
                                                            {srv.name}
                                                        </span>
                                                    </div>
                                                    {currentOwnerGroup &&
                                                        currentOwnerGroup !== editingGroup?.name && (
                                                            <span className="text-[10px] text-amber-400 ml-2 flex-shrink-0">
                                                                In: {currentOwnerGroup}
                                                            </span>
                                                        )}
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-neutral-700">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="px-3.5 py-2 rounded bg-neutral-700 hover:bg-neutral-600 text-neutral-200 font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={busy || !formName.trim()}
                                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-semibold"
                                >
                                    <FontAwesomeIcon icon={faCheck} />
                                    <span>{busy ? 'Saving...' : 'Save Folder'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quick Manage Servers Modal */}
            {assignModalGroup && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 p-4">
                    <div className="w-full max-w-md rounded-lg bg-neutral-800 border border-neutral-700 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-3.5 bg-neutral-900 border-b border-neutral-700">
                            <h3 className="text-sm font-bold text-neutral-100">
                                Manage Servers: {assignModalGroup.name}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setAssignModalGroup(null)}
                                className="text-neutral-400 hover:text-neutral-200"
                            >
                                <FontAwesomeIcon icon={faTimes} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <p className="text-neutral-400">
                                Select the servers to include in{' '}
                                <strong className="text-neutral-200">{assignModalGroup.name}</strong>
                                . If a server currently belongs to another folder, it will automatically be moved here.
                            </p>

                            <div className="max-h-60 overflow-y-auto rounded bg-neutral-900 border border-neutral-700 divide-y divide-neutral-800">
                                {servers.map((srv) => {
                                    const checked = assignSelectedUuids.includes(srv.uuid);
                                    const otherGroup = uuidToGroupName.get(srv.uuid);
                                    return (
                                        <label
                                            key={srv.uuid}
                                            className="flex items-center justify-between px-3 py-2.5 hover:bg-neutral-800 cursor-pointer"
                                        >
                                            <div className="flex items-center space-x-2.5 min-w-0">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => {
                                                        setAssignSelectedUuids((prev) =>
                                                            prev.includes(srv.uuid)
                                                                ? prev.filter((u) => u !== srv.uuid)
                                                                : [...prev, srv.uuid]
                                                        );
                                                    }}
                                                    className="rounded bg-neutral-800 border-neutral-600 text-cyan-500"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-neutral-100 font-medium truncate">
                                                        {srv.name}
                                                    </p>
                                                    <p className="text-[10px] text-neutral-500 font-mono">
                                                        {srv.allocation}
                                                    </p>
                                                </div>
                                            </div>

                                            {otherGroup && otherGroup !== assignModalGroup.name && (
                                                <span className="text-[10px] text-amber-400 ml-2 flex-shrink-0">
                                                    From: {otherGroup}
                                                </span>
                                            )}
                                        </label>
                                    );
                                })}
                            </div>

                            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-neutral-700">
                                <button
                                    type="button"
                                    onClick={() => setAssignModalGroup(null)}
                                    className="px-3.5 py-2 rounded bg-neutral-700 hover:bg-neutral-600 text-neutral-200 font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={handleSaveAssignModal}
                                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-semibold"
                                >
                                    <FontAwesomeIcon icon={faCheck} />
                                    <span>{busy ? 'Saving...' : 'Save Changes'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};