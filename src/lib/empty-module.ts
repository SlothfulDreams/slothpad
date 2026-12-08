// Browser stand-in for Node's `module` built-in. wasmoon only imports it on its
// Node.js code path, but the bundler still has to resolve it (see next.config.ts).
export {};
