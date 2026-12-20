import { getPrisma } from "./prisma";

export const WORKSPACE_ROLES = ["ADMIN", "EDITOR", "VIEWER"];

export function canViewWorkspace(role) {
    return role === "ADMIN" || role === "EDITOR" || role === "VIEWER";
}

export function canEditWorkspace(role) {
    return role === "ADMIN" || role === "EDITOR";
}

export function canAdminWorkspace(role) {
    return role === "ADMIN";
}

export async function getUserWorkspaceRole(userId, workspaceId) {
    if (!userId || !workspaceId) return null;
    const prisma = getPrisma();
    const member = await prisma.workspaceMember.findUnique({
        where: {
            workspaceId_userId: { workspaceId, userId },
        },
        select: { role: true },
    });
    return member?.role || null;
}

/**
 * Checks whether an authenticated user can view or manage a link,
 * considering both personal ownership and Team Workspace RBAC.
 */
export async function resolveLinkPermissions(link, userId) {
    if (!link || !userId) {
        return { isOwner: false, canView: false, canManage: false, workspaceRole: null };
    }

    const isPersonalOwner = Boolean(link.userId && link.userId === userId);
    if (link.workspaceId) {
        const role = await getUserWorkspaceRole(userId, link.workspaceId);
        return {
            isOwner: isPersonalOwner || role === "ADMIN",
            canView: canViewWorkspace(role),
            canManage: canEditWorkspace(role),
            workspaceRole: role,
        };
    }

    return {
        isOwner: isPersonalOwner,
        canView: isPersonalOwner,
        canManage: isPersonalOwner,
        workspaceRole: null,
    };
}

/**
 * Validates optional workspaceId and folderId before writing a Link or BioPage.
 * Prevents cross-tenant IDOR by verifying membership and folder scope strictly on the server.
 */
export async function validateWorkspaceAndFolderAccess({ userId, workspaceId = null, folderId = null }) {
    const prisma = getPrisma();
    const targetWorkspaceId = workspaceId || null;

    if (targetWorkspaceId) {
        if (!userId) {
            return { ok: false, status: 401, message: "Sign in required to assign a workspace." };
        }
        const role = await getUserWorkspaceRole(userId, targetWorkspaceId);
        if (!canEditWorkspace(role)) {
            return {
                ok: false,
                status: 403,
                message: "You need ADMIN or EDITOR permissions in this workspace to create or modify links.",
            };
        }
    }

    if (folderId) {
        if (!userId) {
            return { ok: false, status: 401, message: "Sign in required to assign a campaign folder." };
        }
        const folder = await prisma.campaignFolder.findUnique({
            where: { id: folderId },
            select: { id: true, userId: true, workspaceId: true },
        });
        if (!folder) {
            return { ok: false, status: 404, message: "Selected campaign folder was not found." };
        }

        if (folder.workspaceId) {
            if (targetWorkspaceId && targetWorkspaceId !== folder.workspaceId) {
                return {
                    ok: false,
                    status: 422,
                    message: "Campaign folder does not belong to the selected workspace.",
                };
            }
            const role = await getUserWorkspaceRole(userId, folder.workspaceId);
            if (!canEditWorkspace(role)) {
                return { ok: false, status: 403, message: "Insufficient permissions for this workspace folder." };
            }
            return { ok: true, workspaceId: folder.workspaceId, folderId: folder.id };
        }

        // Personal folder
        if (targetWorkspaceId || folder.userId !== userId) {
            return { ok: false, status: 403, message: "Campaign folder does not belong to your account." };
        }
        return { ok: true, workspaceId: null, folderId: folder.id };
    }

    return { ok: true, workspaceId: targetWorkspaceId, folderId: null };
}

export function slugifyWorkspaceName(name = "") {
    const base = String(name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 42);
    return base.length >= 3 ? base : `team-${Math.random().toString(36).slice(2, 7)}`;
}
