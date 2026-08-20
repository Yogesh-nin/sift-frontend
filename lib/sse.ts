/**
 * Reading server-sent events off a `fetch` response body.
 *
 * **Not `EventSource`, and it cannot be.** `EventSource` issues a GET, carries no
 * request body and accepts no headers - so it can neither send the question nor
 * present the bearer token. Asking a question is a write that appends two rows
 * and spends money, so the backend made it a POST, which leaves reading the
 * stream by hand as the only option. That is a normal trade rather than a
 * workaround, with one thing genuinely lost: `EventSource`'s automatic reconnect.
 * Reconnecting is the wrong behaviour here anyway - a resumed connection would
 * re-ask a question that has already been paid for and half-answered.
 *
 * The parser is deliberately minimal. It handles the framing this one endpoint
 * emits (`event:` + a single `data:` line, blank line terminated) plus the parts
 * of the spec that are cheap insurance: multi-line `data`, comment lines, and
 * frames split across TCP chunks. It does **not** implement `id:`/`retry:`, since
 * there is nothing to resume to.
 */

/** One decoded frame. `event` defaults to "message" per the spec, though this backend always names it. */
export interface SseFrame {
  event: string;
  data: string;
}

/**
 * Yields frames until the stream ends.
 *
 * The two subtleties, both of which produce bugs that only appear under real
 * network conditions rather than in a test that fulfils the whole body at once:
 *
 * 1. **`TextDecoder` with `{ stream: true }`.** A multi-byte character can be
 *    split across two chunks, and decoding each chunk independently turns it into
 *    a pair of replacement characters. Any answer in a non-Latin script would be
 *    corrupted at random points.
 * 2. **A buffer across chunks.** A frame boundary is a blank line, and nothing
 *    guarantees a chunk ends on one. Parsing chunk-by-chunk drops the tail of
 *    every frame that straddles a boundary.
 */
export async function* readSseFrames(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseFrame> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        // Anything left without its terminating blank line is a truncated frame
        // - the connection dropped mid-write. Dropping it is correct: half a
        // JSON payload is not a partial answer, it is not an answer.
        return;
      }

      // Normalising the line endings up front lets everything below split on a
      // single "\n". Safe because every `data:` payload here is JSON, and
      // `JSON.stringify` escapes a real carriage return as `\r` rather than
      // emitting one.
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = parseFrame(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (frame) yield frame;
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    // Runs on an early `return` out of the consumer's `for await` too - which is
    // exactly what happens when the `done` event arrives and the caller stops
    // reading. Without it the socket is held open until the tab is closed.
    reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** One frame's worth of lines. Returns null for a frame carrying no data (a keep-alive comment). */
function parseFrame(raw: string): SseFrame | null {
  let event = "message";
  const data: string[] = [];

  for (const line of raw.split("\n")) {
    // A line beginning with a colon is a comment. Proxies and keep-alives use
    // them, and treating one as a field would invent an empty event.
    if (line.startsWith(":") || line === "") continue;

    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    // "Optional single leading space after the colon", per the spec - stripping
    // exactly one rather than trimming, since trailing whitespace can be content.
    const value =
      colon === -1
        ? ""
        : line.slice(line[colon + 1] === " " ? colon + 2 : colon + 1);

    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }

  return data.length === 0 ? null : { event, data: data.join("\n") };
}
