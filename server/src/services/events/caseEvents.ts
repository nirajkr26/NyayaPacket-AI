import { EventEmitter } from "events";
import { logger } from "../../utils/logger.js";

export interface CaseStreamEvent {
  caseId: string;
  type: "EVIDENCE_UPDATED" | "TIMELINE_UPDATED" | "PACKET_UPDATED" | "STATUS_UPDATED" | "HEARTBEAT";
  payload: any;
  timestamp: string;
}

class CaseEventsEmitter extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(200);
  }

  notifyCaseUpdate(caseId: string, type: CaseStreamEvent["type"], payload: any = {}) {
    const event: CaseStreamEvent = {
      caseId,
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    logger.debug({ caseId, type }, "Broadcasting SSE case event");
    this.emit(`case:${caseId}`, event);
  }
}

export const caseEvents = new CaseEventsEmitter();
