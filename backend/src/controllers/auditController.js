import { listAuditLogs } from "../services/auditQueryService.js";

export async function getAuditLogs(req, res) {
  res.json(await listAuditLogs(req.validated.query));
}
