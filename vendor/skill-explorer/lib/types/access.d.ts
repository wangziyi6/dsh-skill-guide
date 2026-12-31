/** Skill-center trust fence: loopback or an officially admitted Host connection passes.
 * Without an admission the fence stays loopback-only; the shared decision lives in the generated copy.
 */
import type { IncomingMessage } from 'node:http';
import type { Context } from '@deepseek-ai/cordis';
export interface HostConnectionService {
    admit?: (request: IncomingMessage) => {
        readonly peer?: unknown;
        readonly rejection?: unknown;
    };
}
/**
 * Whether this request may enter any /api/dsh-skill-explorer route.
 * @param ctx - host context; may expose the official connection service.
 * @param request - the incoming HTTP request.
 * @returns true for loopback or an admitted host connection.
 */
export declare function isSkillExplorerAllowed(ctx: Context, request: IncomingMessage, connection?: HostConnectionService | undefined): boolean;
export declare function captureConnection(ctx: Context): () => HostConnectionService | undefined;
