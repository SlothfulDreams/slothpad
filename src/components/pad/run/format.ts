const MAX_DEPTH = 4;

/** Renders a value roughly the way Node's console.log would. */
export function formatValue(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): string {
  if (typeof value === "string") {
    return depth === 0 ? value : JSON.stringify(value);
  }
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "function") {
    return `[Function: ${value.name || "(anonymous)"}]`;
  }
  if (typeof value !== "object" || value === null) return String(value);
  if (value instanceof Error)
    return value.stack ?? `${value.name}: ${value.message}`;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (seen.has(value)) return "[Circular]";
  if (depth >= MAX_DEPTH) return Array.isArray(value) ? "[Array]" : "[Object]";

  seen.add(value);
  const inner = (v: unknown) => formatValue(v, depth + 1, seen);
  let out: string;
  if (Array.isArray(value)) {
    out = value.length ? `[ ${value.map(inner).join(", ")} ]` : "[]";
  } else if (value instanceof Map) {
    const items = [...value].map(([k, v]) => `${inner(k)} => ${inner(v)}`);
    out = `Map(${value.size}) {${items.length ? ` ${items.join(", ")} ` : ""}}`;
  } else if (value instanceof Set) {
    const items = [...value].map(inner);
    out = `Set(${value.size}) {${items.length ? ` ${items.join(", ")} ` : ""}}`;
  } else {
    const entries = Object.entries(value).map(([k, v]) => `${k}: ${inner(v)}`);
    const name = value.constructor?.name;
    const prefix = name && name !== "Object" ? `${name} ` : "";
    out = entries.length ? `${prefix}{ ${entries.join(", ")} }` : `${prefix}{}`;
  }
  seen.delete(value);
  return out;
}
