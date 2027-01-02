export function activeVisitKey(userId: number, clinicId?: number) {
    return clinicId === undefined
        ? `his:active-visit:${userId}`
        : `his:active-visit:${userId}:${clinicId}`;
}
