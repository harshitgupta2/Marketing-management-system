export function writeAudit(db, entry) {
  return db.auditLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      itemType: entry.itemType,
      itemId: entry.itemId,
      campaignId: entry.campaignId || null,
      previousValue: entry.previousValue === undefined ? undefined : entry.previousValue,
      newValue: entry.newValue === undefined ? undefined : entry.newValue,
    },
  });
}
