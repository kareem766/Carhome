const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("account deletion action remains fail-closed", () => {
  const guards = [...source.matchAll(/if\s*\(body\.action\s*===\s*"delete"\)\s*\{/g)];
  if (guards.length !== 1) {
    throw new Error(`Expected exactly one delete-action guard, found ${guards.length}.`);
  }

  const start = guards[0].index ?? -1;
  const end = source.indexOf("\n }", start);
  if (start < 0 || end < 0) throw new Error("Could not isolate the delete-action guard.");

  const guard = source.slice(start, end);
  if (!guard.includes("return send(") || !guard.includes("},409);")) {
    throw new Error("Delete action must return HTTP 409 before any other operation.");
  }
  if (/\.delete\s*\(|deleteUser\s*\(/.test(guard)) {
    throw new Error("Delete action guard must not perform database or Auth deletion.");
  }
});
