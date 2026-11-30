import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:net";
import { scanBufferWithClamAV } from "../lib/security/file-scan";

async function withClamAvResponse(response: string, run: () => Promise<void>) {
  const previousHost = process.env.CLAMAV_HOST;
  const previousPort = process.env.CLAMAV_PORT;
  const server = createServer((socket) => {
    let received = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      received = Buffer.concat([received, chunk]);
      if (received.length >= 4 && received.subarray(-4).equals(Buffer.alloc(4))) {
        socket.end(response);
      }
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("ClamAV test server did not bind a TCP port");

  process.env.CLAMAV_HOST = "127.0.0.1";
  process.env.CLAMAV_PORT = String(address.port);
  try {
    await run();
  } finally {
    if (previousHost === undefined) delete process.env.CLAMAV_HOST;
    else process.env.CLAMAV_HOST = previousHost;
    if (previousPort === undefined) delete process.env.CLAMAV_PORT;
    else process.env.CLAMAV_PORT = previousPort;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("ClamAV INSTREAM parser accepts NUL-terminated clean responses", async () => {
  await withClamAvResponse("stream: OK\\0", async () => {
    const result = await scanBufferWithClamAV(Buffer.from("%PDF-1.7 synthetic clean document"));
    assert.deepEqual(result, { status: "clean" });
  });
});

test("ClamAV INSTREAM parser recognizes infected responses with NUL terminators", async () => {
  await withClamAvResponse("stream: Eicar-Test-Signature FOUND\\0", async () => {
    const result = await scanBufferWithClamAV(Buffer.from("synthetic infected payload"));
    assert.equal(result.status, "infected");
    if (result.status === "infected") assert.match(result.reason, /FOUND/i);
  });
});
