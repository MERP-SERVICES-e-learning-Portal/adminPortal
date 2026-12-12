import { uid } from './utils.ts';

export type AuditAction = string;
export type AuditEntry = {
  id: string;
  actor: string;
  action: AuditAction;
  target: string;
  detail?: string;
  link?: string;
  at: string;
};

export type TelemetryEvent = {
  name: string;
  actor?: string;
  properties?: Record<string, string | number | boolean>;
  at: string;
};

export type TrackerSink = {
  onAudit?: (entry: AuditEntry) => void;
  onEvent?: (event: TelemetryEvent) => void;
};

let activeSink: TrackerSink = {};

/**
 * Configure a production telemetry/audit sink (e.g. HTTP endpoint, Sentry, Datadog).
 */
export function configureTracker(sink: TrackerSink): void {
  activeSink = sink;
}

/**
 * Creates a normalized, immutable AuditEntry and forwards it to the configured sink.
 */
export function createAuditRecord(
  input: { action: AuditAction; target: string; detail?: string; link?: string },
  actor: string,
): AuditEntry {
  const entry: AuditEntry = {
    id: uid('au'),
    at: new Date().toISOString(),
    actor: actor.trim() || 'Admin',
    action: input.action,
    target: input.target,
    ...(input.detail ? { detail: input.detail } : {}),
    ...(input.link ? { link: input.link } : {}),
  };
  activeSink.onAudit?.(entry);
  return entry;
}

/**
 * Records a structured operational/UI event to the configured telemetry sink.
 */
export function trackEvent(
  name: string,
  properties?: Record<string, string | number | boolean>,
  actor?: string,
): TelemetryEvent {
  const event: TelemetryEvent = {
    name,
    actor,
    properties,
    at: new Date().toISOString(),
  };
  activeSink.onEvent?.(event);
  return event;
}
